import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { sync, type SyncState } from './sync';
import type { Category, Expense, Family, Income, Profile, RecurringBill } from './types';

const EMPTY: never[] = [];

export function useCategories(familyId: string | null, includeArchived = false): Category[] {
  return (
    useLiveQuery(async () => {
      if (!familyId) return [];
      const all = await db.categories.where('family_id').equals(familyId).toArray();
      return all
        .filter((c) => includeArchived || !c.archived_at)
        .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, 'pt-BR'));
    }, [familyId, includeArchived]) ?? EMPTY
  );
}

export function useMembers(familyId: string | null): Profile[] {
  return (
    useLiveQuery(async () => {
      if (!familyId) return [];
      const all = await db.members.where('family_id').equals(familyId).toArray();
      return all.sort((a, b) => a.display_name.localeCompare(b.display_name, 'pt-BR'));
    }, [familyId]) ?? EMPTY
  );
}

export function useFamilyRow(familyId: string | null): Family | undefined {
  return useLiveQuery(async () => (familyId ? db.families.get(familyId) : undefined), [familyId]);
}

/** Todos os gastos (não excluídos) da família, do mais recente para o mais antigo. */
export function useExpenses(familyId: string | null): Expense[] | undefined {
  return useLiveQuery(async () => {
    if (!familyId) return [];
    const all = await db.expenses.where('family_id').equals(familyId).toArray();
    return all
      .filter((e) => !e.deleted_at)
      .sort((a, b) =>
        a.spent_on === b.spent_on ? b.created_at.localeCompare(a.created_at) : b.spent_on.localeCompare(a.spent_on),
      );
  }, [familyId]);
}

/** Todas as entradas (não excluídas) da família, da mais recente para a mais antiga. */
export function useIncomes(familyId: string | null): Income[] | undefined {
  return useLiveQuery(async () => {
    if (!familyId) return [];
    const all = await db.incomes.where('family_id').equals(familyId).toArray();
    return all
      .filter((e) => !e.deleted_at)
      .sort((a, b) =>
        a.received_on === b.received_on
          ? b.created_at.localeCompare(a.created_at)
          : b.received_on.localeCompare(a.received_on),
      );
  }, [familyId]);
}

/** Contas recorrentes ativas da família. */
export function useBills(familyId: string | null): RecurringBill[] | undefined {
  return useLiveQuery(async () => {
    if (!familyId) return [];
    const all = await db.bills.where('family_id').equals(familyId).toArray();
    return all.filter((b) => !b.deleted_at);
  }, [familyId]);
}

export function useRules(familyId: string | null) {
  return (
    useLiveQuery(async () => (familyId ? db.rules.where('family_id').equals(familyId).toArray() : []), [familyId]) ??
    EMPTY
  );
}

/** Quantos lançamentos ainda não foram enviados ao servidor. */
export function usePendingCount(): number {
  return (
    useLiveQuery(
      async () =>
        (await db.expenses.where('_pending').equals(1).count()) +
        (await db.incomes.where('_pending').equals(1).count()) +
        (await db.bills.where('_pending').equals(1).count()),
      [],
    ) ?? 0
  );
}

export function useSyncState(): SyncState {
  const [state, setState] = useState<SyncState>(sync.getState());
  useEffect(() => sync.subscribe(setState), []);
  return state;
}
