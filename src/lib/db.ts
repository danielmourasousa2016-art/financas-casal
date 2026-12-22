import Dexie, { type EntityTable } from 'dexie';
import type { Category, CategoryRule, Expense, Family, Income, Profile, RecurringBill } from './types';

interface MetaRow {
  key: string;
  value: string;
}

/**
 * Base local no aparelho (IndexedDB). O app sempre lê daqui, então funciona sem internet.
 * Linhas com _pending = 1 ainda não foram enviadas ao servidor.
 */
export class LocalDB extends Dexie {
  expenses!: EntityTable<Expense, 'id'>;
  incomes!: EntityTable<Income, 'id'>;
  bills!: EntityTable<RecurringBill, 'id'>;
  categories!: EntityTable<Category, 'id'>;
  rules!: EntityTable<CategoryRule, 'id'>;
  members!: EntityTable<Profile, 'user_id'>;
  families!: EntityTable<Family, 'id'>;
  meta!: EntityTable<MetaRow, 'key'>;

  constructor(name = 'financas-casal') {
    super(name);
    this.version(1).stores({
      expenses: 'id, family_id, spent_on, _pending, [family_id+spent_on]',
      categories: 'id, family_id, _pending',
      rules: 'id, family_id, pattern, _pending, [family_id+pattern]',
      members: 'user_id, family_id',
      families: 'id',
      meta: 'key',
    });
    // Versão 2: entradas de dinheiro (salário, renda extra etc.).
    this.version(2).stores({
      incomes: 'id, family_id, received_on, _pending, [family_id+received_on]',
    });
    // Versão 3: contas recorrentes (aluguel, internet etc.).
    this.version(3).stores({
      bills: 'id, family_id, _pending',
    });
  }
}

export const db = new LocalDB();

export async function getMeta(key: string): Promise<string | undefined> {
  return (await db.meta.get(key))?.value;
}

export async function setMeta(key: string, value: string): Promise<void> {
  await db.meta.put({ key, value });
}

/** Apaga todos os dados locais (usado ao sair da conta). */
export async function clearLocalData(): Promise<void> {
  await db.transaction('rw', [db.expenses, db.incomes, db.bills, db.categories, db.rules, db.members, db.families, db.meta], async () => {
    await Promise.all([
      db.expenses.clear(),
      db.incomes.clear(),
      db.bills.clear(),
      db.categories.clear(),
      db.rules.clear(),
      db.members.clear(),
      db.families.clear(),
      db.meta.clear(),
    ]);
  });
}
