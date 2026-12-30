import { useCallback, useEffect, useMemo, useState } from 'react';
import { listBankTransactions, syncBank, type BankSyncResult, type BankTransaction } from './bank';
import type { Expense } from './types';

const AUTO_SYNC_MS = 6 * 60 * 60 * 1000;
const key = (userId: string) => `banco:ultimaBusca:${userId}`;

/**
 * Lista de pagamentos do banco a conferir. Depois da primeira busca manual,
 * o app busca sozinho quando é aberto (no máximo a cada 6 horas).
 */
export function useBankInbox(userId: string, expenses: Expense[] | undefined) {
  const [all, setAll] = useState<BankTransaction[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const reload = useCallback(async () => {
    try {
      setAll(await listBankTransactions());
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, []);

  const refresh = useCallback(async (): Promise<BankSyncResult> => {
    setSyncing(true);
    try {
      const result = await syncBank();
      localStorage.setItem(key(userId), String(Date.now()));
      await reload();
      return result;
    } finally {
      setSyncing(false);
    }
  }, [reload, userId]);

  useEffect(() => {
    // A busca automática só começa depois da primeira busca manual neste aparelho.
    void reload();
    const last = Number(localStorage.getItem(key(userId)));
    if (last && Date.now() - last > AUTO_SYNC_MS) void refresh().catch(() => undefined);
  }, [reload, refresh, userId]);

  // O gasto lançado tem o mesmo ID do pagamento: some da lista na hora, mesmo sem internet.
  const items = useMemo(() => {
    const done = new Set(expenses?.map((e) => e.id));
    return all?.filter((t) => !done.has(t.id)) ?? null;
  }, [all, expenses]);

  const remove = useCallback((id: string) => setAll((cur) => cur?.filter((t) => t.id !== id) ?? null), []);

  return { items, loadError, syncing, refresh, reload, remove };
}
