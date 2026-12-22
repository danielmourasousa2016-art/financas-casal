import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { db, getMeta, setMeta } from './db';
import { mergeRemote, toServer } from './merge';
import type { Category, CategoryRule, Expense, Income, Profile, RecurringBill } from './types';

type Listener = (s: SyncState) => void;

export interface SyncState {
  online: boolean;
  syncing: boolean;
  lastSyncAt: string | null;
  lastError: string | null;
}

const EXPENSE_COLUMNS =
  'id, family_id, amount_cents, description, spent_on, spent_by, category_id, payment_method, category_source, created_by, created_at, updated_at, deleted_at, server_updated_at';
const INCOME_COLUMNS =
  'id, family_id, amount_cents, description, received_on, received_by, kind, created_by, created_at, updated_at, deleted_at, server_updated_at';
const BILL_COLUMNS =
  'id, family_id, description, amount_cents, due_day, start_month, skipped_months, category_id, payment_method, paid_by, created_by, created_at, updated_at, deleted_at, server_updated_at';
const PAGE = 1000;

/** Tabelas criadas depois da primeira versão: podem ainda não existir no Supabase. */
const NEW_TABLES = ['incomes', 'recurring_bills'] as const;
type NewTable = (typeof NEW_TABLES)[number];
type Table = 'categories' | 'category_rules' | 'expenses' | NewTable;
type Row = Category | CategoryRule | Expense | Income | RecurringBill;

function isNewTable(table: Table): table is NewTable {
  return (NEW_TABLES as readonly string[]).includes(table);
}

/** A tabela ainda não foi criada no Supabase (o SQL dela não foi rodado). */
function isMissingTable(error: unknown): boolean {
  const e = error as { code?: string; message?: string } | null;
  return e?.code === 'PGRST205' || e?.code === '42P01' || /could not find the table|does not exist/i.test(e?.message ?? '');
}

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
  /** Tabelas novas que já existem no servidor, e as que o tempo real está ouvindo. */
  private ready = new Set<NewTable>();
  private listening = new Set<NewTable>();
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
    this.ready.clear();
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
      // Uma tabela nova apareceu depois que começamos a ouvir: passa a ouvir ela também.
      if ([...this.ready].some((t) => !this.listening.has(t)) && this.familyId === familyId && this.channel) {
        const old = this.channel;
        this.channel = null;
        await supabase.removeChannel(old);
        this.listen(familyId);
      }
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
      ['incomes', await db.incomes.where('_pending').equals(1).toArray()],
      ['recurring_bills', await db.bills.where('_pending').equals(1).toArray()],
    ] as const) {
      try {
        await this.pushTable(table, rows as Row[]);
      } catch (err) {
        // Os dados ficam guardados no aparelho até a tabela ser criada no Supabase.
        if (isNewTable(table) && isMissingTable(err)) {
          this.ready.delete(table);
          continue;
        }
        errors.push(err);
      }
    }
    if (errors.length) throw errors[0];
  }

  private async pushTable(table: Table, rows: Row[]) {
    if (rows.length === 0) return;

    // Gastos, entradas e contas lançados pela outra pessoa: o "upsert" passaria pela regra de
    // inserção (que exige created_by = quem envia) e seria recusado pelo Supabase.
    // Para esses, envia como alteração (update) do registro que já existe.
    if (table === 'expenses' || isNewTable(table)) {
      const { data: auth } = await supabase.auth.getSession();
      const me = auth.session?.user.id;
      const others = me ? rows.filter((r) => 'created_by' in r && r.created_by !== me) : [];
      if (others.length) {
        rows = rows.filter((r) => !others.includes(r));
        let firstError: unknown = null;
        for (const row of others) {
          // family_id, created_by e created_at não mudam (o servidor também protege).
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { family_id, created_by, created_at, ...changes } = toServer(row) as Record<string, unknown>;
          const one = await supabase.from(table).update(changes).eq('id', row.id).select();
          if (one.error) {
            if (!one.error.code || isMissingTable(one.error)) throw one.error;
            firstError ??= one.error;
          } else await this.applyRemote(table, (one.data ?? []) as never[], [row]);
        }
        if (rows.length === 0) {
          if (firstError) throw firstError;
          return;
        }
        if (firstError) {
          await this.pushTable(table, rows).catch(() => undefined);
          throw firstError;
        }
      }
    }

    const conflict = table === 'category_rules' ? 'family_id,pattern' : 'id';
    const send = (batch: Row[]) =>
      supabase.from(table).upsert(batch.map((r) => toServer(r)), { onConflict: conflict }).select();

    const { data, error } = await send(rows);
    if (!error) {
      // Guarda a versão que ficou no servidor (pode ser mais nova que a nossa).
      await this.applyRemote(table, (data ?? []) as never[], rows);
      return;
    }
    // Sem internet (ou tabela ainda não criada): tenta tudo de novo depois.
    if (!('code' in error) || !error.code || isMissingTable(error)) throw error;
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

    await this.pullChanges('expenses', EXPENSE_COLUMNS, `expensesCursor:${familyId}`, familyId);
    await this.pullChanges('incomes', INCOME_COLUMNS, `incomesCursor:${familyId}`, familyId);
    await this.pullChanges('recurring_bills', BILL_COLUMNS, `billsCursor:${familyId}`, familyId);
  }

  /** Só o que mudou desde a última vez (por data do servidor). Tabela nova que ainda não existe é pulada. */
  private async pullChanges(table: 'expenses' | NewTable, columns: string, cursorKey: string, familyId: string) {
    let cursor = (await getMeta(cursorKey)) ?? '1970-01-01T00:00:00Z';
    for (;;) {
      const { data, error } = await supabase
        .from(table)
        .select(columns)
        .eq('family_id', familyId)
        .gt('server_updated_at', cursor)
        .order('server_updated_at', { ascending: true })
        .limit(PAGE);
      if (error) {
        if (isNewTable(table) && isMissingTable(error)) {
          this.ready.delete(table);
          return;
        }
        throw error;
      }
      if (isNewTable(table)) this.ready.add(table);
      const rows = (data ?? []) as unknown as (Row & { server_updated_at: string })[];
      if (rows.length === 0) break;
      await this.applyRemote(table, rows);
      cursor = rows[rows.length - 1].server_updated_at;
      await setMeta(cursorKey, cursor);
      if (rows.length < PAGE) break;
    }
  }

  /** Junta as linhas do servidor com as do aparelho, respeitando alterações locais mais novas. */
  private async applyRemote(
    table: Table,
    remoteRows: Row[],
    sentRows?: Row[],
  ) {
    if (remoteRows.length === 0) return;
    const store = {
      expenses: db.expenses,
      incomes: db.incomes,
      recurring_bills: db.bills,
      categories: db.categories,
      category_rules: db.rules,
    }[table];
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
    let channel = supabase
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
      });
    // Só ouve as tabelas novas que já existem; senão o tempo real inteiro falharia.
    this.listening = new Set(this.ready);
    for (const table of this.listening) {
      channel = channel.on('postgres_changes', { event: '*', schema: 'public', table, filter }, (p) => {
        if (p.new && 'id' in p.new) void this.applyRemote(table, [p.new as Row]);
      });
    }
    channel
      .subscribe((status) => {
        // Ao (re)conectar, busca o que pode ter sido perdido enquanto estava desconectado.
        if (status === 'SUBSCRIBED') void this.syncNow();
      });
    this.channel = channel;
  }
}

export const sync = new SyncEngine();
