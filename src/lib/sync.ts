import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { db, getMeta, setMeta } from './db';
import { mergeRemote, toServer } from './merge';
import type { Category, CategoryRule, Expense, Profile } from './types';

type Listener = (s: SyncState) => void;

export interface SyncState {
  online: boolean;
  syncing: boolean;
  lastSyncAt: string | null;
  lastError: string | null;
}

const EXPENSE_COLUMNS =
  'id, family_id, amount_cents, description, spent_on, spent_by, category_id, payment_method, category_source, created_by, created_at, updated_at, deleted_at, server_updated_at';
const PAGE = 1000;

/**
 * Motor de sincronização:
 * 1. Envia o que está pendente no aparelho (upsert pelo ID: reenviar nunca duplica).
 * 2. Baixa o que mudou no servidor desde a última vez.
 * 3. Fica ouvindo o Supabase Realtime para receber, em segundos, o que o outro celular lançou.
 */
class SyncEngine {
  private familyId: string | null = null;
  private channel: RealtimeChannel | null = null;
  private running: Promise<void> | null = null;
  private again = false;
  private listeners = new Set<Listener>();
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private state: SyncState = {
    online: typeof navigator === 'undefined' ? true : navigator.onLine,
    syncing: false,
    lastSyncAt: null,
    lastError: null,
  };

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.set({ online: true });
        this.syncNow();
      });
      window.addEventListener('offline', () => this.set({ online: false }));
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') this.syncNow();
      });
    }
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.state);
    return () => this.listeners.delete(fn);
  }

  getState(): SyncState {
    return this.state;
  }

  private set(patch: Partial<SyncState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l(this.state));
  }

  async start(familyId: string) {
    if (this.familyId === familyId) return;
    const previous = this.channel;
    this.channel = null;
    this.familyId = familyId;
    if (previous) await supabase.removeChannel(previous);
    this.state.lastSyncAt = (await getMeta(`lastSyncAt:${familyId}`)) ?? null;
    this.listen(familyId);
    await this.syncNow();
  }

  async stop() {
    const previous = this.channel;
    this.channel = null;
    this.familyId = null;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (previous) await supabase.removeChannel(previous);
  }

  /** Pede uma sincronização. Se já houver uma em andamento, outra roda logo em seguida. */
  syncNow(): Promise<void> {
    if (!this.familyId) return Promise.resolve();
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = (async () => {
      do {
        this.again = false;
        await this.runOnce();
      } while (this.again);
    })().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async runOnce() {
    const familyId = this.familyId;
    if (!familyId) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.set({ online: false });
      return;
    }
    this.set({ syncing: true });
    try {
      await this.push();
      await this.pull(familyId);
      const now = new Date().toISOString();
      await setMeta(`lastSyncAt:${familyId}`, now);
      this.set({ syncing: false, online: true, lastSyncAt: now, lastError: null });
    } catch (err) {
      const message = err instanceof Error ? err.message : String((err as { message?: string })?.message ?? err);
      this.set({ syncing: false, lastError: message });
      // Tenta de novo em 15 segundos (por exemplo, se a internet oscilou).
      if (this.retryTimer) clearTimeout(this.retryTimer);
      this.retryTimer = setTimeout(() => this.syncNow(), 15_000);
    }
  }

  // ------------------------------------------------------------------ envio

  private async push() {
    // Ordem importa: categorias antes dos gastos e das regras que apontam para elas.
    // Um erro em uma tabela não impede o envio das outras.
    const errors: unknown[] = [];
    for (const [table, rows] of [
      ['categories', await db.categories.where('_pending').equals(1).toArray()],
      ['category_rules', await db.rules.where('_pending').equals(1).toArray()],
      ['expenses', await db.expenses.where('_pending').equals(1).toArray()],
    ] as const) {
      try {
        await this.pushTable(table, rows as (Category | CategoryRule | Expense)[]);
      } catch (err) {
        errors.push(err);
      }
    }
    if (errors.length) throw errors[0];
  }

  private async pushTable(table: 'categories' | 'category_rules' | 'expenses', rows: (Category | CategoryRule | Expense)[]) {
    if (rows.length === 0) return;
    const conflict = table === 'category_rules' ? 'family_id,pattern' : 'id';
    const send = (batch: (Category | CategoryRule | Expense)[]) =>
      supabase.from(table).upsert(batch.map((r) => toServer(r)), { onConflict: conflict }).select();

    const { data, error } = await send(rows);
    if (!error) {
      // Guarda a versão que ficou no servidor (pode ser mais nova que a nossa).
      await this.applyRemote(table, (data ?? []) as never[], rows);
      return;
    }
    // Sem internet: tenta tudo de novo depois.
    if (!('code' in error) || !error.code) throw error;
    // Erro de dados em alguma linha: envia uma a uma para que as outras não fiquem travadas.
    let firstError: unknown = null;
    for (const row of rows) {
      const one = await send([row]);
      if (one.error) firstError ??= one.error;
      else await this.applyRemote(table, (one.data ?? []) as never[], [row]);
    }
    if (firstError) throw firstError;
  }

  // ---------------------------------------------------------------- download

  private async pull(familyId: string) {
    const [cats, rules, members, family] = await Promise.all([
      supabase.from('categories').select('*').eq('family_id', familyId),
      supabase.from('category_rules').select('*').eq('family_id', familyId),
      supabase.from('profiles').select('user_id, family_id, display_name').eq('family_id', familyId),
      supabase.from('families').select('*').eq('id', familyId).maybeSingle(),
    ]);
    for (const r of [cats, rules, members, family]) if (r.error) throw r.error;

    await this.applyRemote('categories', (cats.data ?? []) as Category[]);
    await this.applyRemote('category_rules', (rules.data ?? []) as CategoryRule[]);
    await db.transaction('rw', db.members, db.families, async () => {
      await db.members.where('family_id').equals(familyId).delete();
      await db.members.bulkPut((members.data ?? []) as Profile[]);
      if (family.data) await db.families.put(family.data);
    });

    // Gastos: só o que mudou desde a última vez (por data do servidor).
    const cursorKey = `expensesCursor:${familyId}`;
    let cursor = (await getMeta(cursorKey)) ?? '1970-01-01T00:00:00Z';
    for (;;) {
      const { data, error } = await supabase
        .from('expenses')
        .select(EXPENSE_COLUMNS)
        .eq('family_id', familyId)
        .gt('server_updated_at', cursor)
        .order('server_updated_at', { ascending: true })
        .limit(PAGE);
      if (error) throw error;
      const rows = (data ?? []) as (Expense & { server_updated_at: string })[];
      if (rows.length === 0) break;
      await this.applyRemote('expenses', rows);
      cursor = rows[rows.length - 1].server_updated_at;
      await setMeta(cursorKey, cursor);
      if (rows.length < PAGE) break;
    }
  }

  /** Junta as linhas do servidor com as do aparelho, respeitando alterações locais mais novas. */
  private async applyRemote(
    table: 'categories' | 'category_rules' | 'expenses',
    remoteRows: (Category | CategoryRule | Expense)[],
    sentRows?: (Category | CategoryRule | Expense)[],
  ) {
    if (remoteRows.length === 0) return;
    const store = table === 'expenses' ? db.expenses : table === 'categories' ? db.categories : db.rules;
    await db.transaction('rw', store, async () => {
      for (const raw of remoteRows) {
        const remote = { ...raw } as Record<string, unknown>;
        delete remote.server_updated_at;
        const typed = remote as unknown as Expense & Category & CategoryRule;
        // Regras são únicas por padrão (texto); o servidor pode ter outro ID para o mesmo padrão.
        if (table === 'category_rules') {
          const sameId = await db.rules.get(typed.id);
          const samePattern = await db.rules
            .where('[family_id+pattern]')
            .equals([typed.family_id, typed.pattern])
            .first();
          if (samePattern && samePattern.id !== typed.id) await db.rules.delete(samePattern.id);
          const local = sameId ?? samePattern;
          const merged = mergeRemote(local && local.id === typed.id ? local : undefined, typed);
          await db.rules.put(merged);
          continue;
        }
        const local = (await (store as typeof db.expenses).get(typed.id)) as Expense | undefined;
        const sent = sentRows?.find((s) => s.id === typed.id);
        // Se acabamos de enviar esta linha e ela não mudou de novo no aparelho, ela está sincronizada.
        const stillSame = sent && local && local.updated_at === sent.updated_at;
        const merged = stillSame ? { ...typed, _pending: 0 as const } : mergeRemote(local, typed);
        await (store as typeof db.expenses).put(merged as Expense);
      }
    });
  }

  // ---------------------------------------------------------------- tempo real

  private listen(familyId: string) {
    const filter = `family_id=eq.${familyId}`;
    const channel = supabase
      .channel(`familia-${familyId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses', filter }, (p) => {
        if (p.new && 'id' in p.new) void this.applyRemote('expenses', [p.new as Expense]);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories', filter }, (p) => {
        if (p.new && 'id' in p.new) void this.applyRemote('categories', [p.new as Category]);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'category_rules', filter }, (p) => {
        if (p.new && 'id' in p.new) void this.applyRemote('category_rules', [p.new as CategoryRule]);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter }, (p) => {
        if (p.new && 'user_id' in p.new) void db.members.put(p.new as Profile);
      })
      .subscribe((status) => {
        // Ao (re)conectar, busca o que pode ter sido perdido enquanto estava desconectado.
        if (status === 'SUBSCRIBED') void this.syncNow();
      });
    this.channel = channel;
  }
}

export const sync = new SyncEngine();
