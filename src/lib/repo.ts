import { db } from './db';
import { sync } from './sync';
import { uuid } from './uuid';
import { normalizeDescription } from './categorize/normalize';
import { billExpenseId } from './bills';
import type { Category, CategoryRule, CategorySource, Expense, Income, IncomeKind, PaymentMethod, RecurringBill } from './types';

/**
 * Todas as gravações passam por aqui: salvam primeiro no aparelho (marcadas como pendentes)
 * e depois pedem a sincronização. Assim o app funciona igual com ou sem internet.
 */

export interface ExpenseInput {
  amount_cents: number;
  description: string;
  spent_on: string;
  spent_by: string;
  category_id: string;
  payment_method: PaymentMethod | null;
  category_source: CategorySource;
}

export async function createExpense(familyId: string, userId: string, input: ExpenseInput, id = uuid()): Promise<Expense> {
  const now = new Date().toISOString();
  const expense: Expense = {
    id,
    family_id: familyId,
    ...input,
    description: input.description.trim(),
    created_by: userId,
    created_at: now,
    updated_at: now,
    deleted_at: null,
    _pending: 1,
  };
  await db.expenses.put(expense);
  void sync.syncNow();
  return expense;
}

export async function updateExpense(id: string, input: ExpenseInput): Promise<void> {
  const current = await db.expenses.get(id);
  if (!current) throw new Error('Gasto não encontrado.');
  await db.expenses.put({
    ...current,
    ...input,
    description: input.description.trim(),
    updated_at: new Date().toISOString(),
    _pending: 1,
  });
  void sync.syncNow();
}

/** Exclusão lógica: o gasto some das telas e o outro celular também fica sabendo. */
export async function deleteExpense(id: string): Promise<void> {
  const current = await db.expenses.get(id);
  if (!current) return;
  const now = new Date().toISOString();
  await db.expenses.put({ ...current, deleted_at: now, updated_at: now, _pending: 1 });
  void sync.syncNow();
}

export interface IncomeInput {
  amount_cents: number;
  description: string;
  received_on: string;
  received_by: string;
  kind: IncomeKind;
}

export async function createIncome(familyId: string, userId: string, input: IncomeInput): Promise<Income> {
  const now = new Date().toISOString();
  const income: Income = {
    id: uuid(),
    family_id: familyId,
    ...input,
    description: input.description.trim(),
    created_by: userId,
    created_at: now,
    updated_at: now,
    deleted_at: null,
    _pending: 1,
  };
  await db.incomes.put(income);
  void sync.syncNow();
  return income;
}

export async function updateIncome(id: string, input: IncomeInput): Promise<void> {
  const current = await db.incomes.get(id);
  if (!current) throw new Error('Entrada não encontrada.');
  await db.incomes.put({
    ...current,
    ...input,
    description: input.description.trim(),
    updated_at: new Date().toISOString(),
    _pending: 1,
  });
  void sync.syncNow();
}

export async function deleteIncome(id: string): Promise<void> {
  const current = await db.incomes.get(id);
  if (!current) return;
  const now = new Date().toISOString();
  await db.incomes.put({ ...current, deleted_at: now, updated_at: now, _pending: 1 });
  void sync.syncNow();
}

export type BillInput = Pick<
  RecurringBill,
  'description' | 'amount_cents' | 'due_day' | 'start_month' | 'category_id' | 'payment_method' | 'paid_by'
>;

export async function createBill(familyId: string, userId: string, input: BillInput): Promise<void> {
  const now = new Date().toISOString();
  await db.bills.put({
    id: uuid(),
    family_id: familyId,
    ...input,
    description: input.description.trim(),
    skipped_months: [],
    created_by: userId,
    created_at: now,
    updated_at: now,
    deleted_at: null,
    _pending: 1,
  });
  void sync.syncNow();
}

async function patchBill(id: string, patch: (bill: RecurringBill) => Partial<RecurringBill>): Promise<void> {
  const current = await db.bills.get(id);
  if (!current) throw new Error('Conta não encontrada.');
  await db.bills.put({ ...current, ...patch(current), updated_at: new Date().toISOString(), _pending: 1 });
  void sync.syncNow();
}

export function updateBill(id: string, input: BillInput): Promise<void> {
  return patchBill(id, () => ({ ...input, description: input.description.trim() }));
}

/** Tira a conta da lista. Os gastos dos meses já pagos continuam no histórico. */
export function deleteBill(id: string): Promise<void> {
  return patchBill(id, () => ({ deleted_at: new Date().toISOString() }));
}

/** Pula (ou volta a cobrar) a conta em um mês. */
export function setBillSkipped(id: string, month: string, skipped: boolean): Promise<void> {
  return patchBill(id, (b) => ({
    skipped_months: [...b.skipped_months.filter((m) => m !== month), ...(skipped ? [month] : [])],
  }));
}

/** Paga a conta do mês: lança um gasto comum. Repetir para o mesmo mês nunca cria um segundo gasto. */
export async function payBill(
  bill: RecurringBill,
  month: string,
  userId: string,
  input: { amount_cents: number; spent_on: string; spent_by: string },
): Promise<void> {
  const id = billExpenseId(bill.id, month);
  const now = new Date().toISOString();
  // Se já foi paga e desfeita antes, reaproveita o mesmo registro.
  const previous = await db.expenses.get(id);
  await db.expenses.put({
    id,
    family_id: bill.family_id,
    description: bill.description,
    category_id: bill.category_id,
    payment_method: bill.payment_method,
    category_source: 'manual',
    ...input,
    created_by: previous?.created_by ?? userId,
    created_at: previous?.created_at ?? now,
    updated_at: now,
    deleted_at: null,
    _pending: 1,
  });
  void sync.syncNow();
}

/** Memoriza uma correção: "descrição parecida" -> categoria escolhida. */
export async function learnCategory(familyId: string, description: string, categoryId: string): Promise<void> {
  const pattern = normalizeDescription(description).pattern;
  if (!pattern) return;
  const existing = await db.rules.where('[family_id+pattern]').equals([familyId, pattern]).first();
  const now = new Date().toISOString();
  const rule: CategoryRule = existing
    ? {
        ...existing,
        category_id: categoryId,
        hits: existing.category_id === categoryId ? existing.hits + 1 : 1,
        updated_at: now,
        _pending: 1,
      }
    : { id: uuid(), family_id: familyId, pattern, category_id: categoryId, hits: 1, updated_at: now, _pending: 1 };
  await db.rules.put(rule);
  void sync.syncNow();
}

const PALETTE = ['#0ea5e9', '#f97316', '#84cc16', '#a855f7', '#14b8a6', '#f43f5e', '#eab308', '#6366f1'];

export async function createCategory(familyId: string, name: string, icon: string): Promise<Category> {
  const trimmed = name.trim();
  await assertUniqueName(familyId, trimmed);
  const all = await db.categories.where('family_id').equals(familyId).toArray();
  const now = new Date().toISOString();
  const category: Category = {
    id: uuid(),
    family_id: familyId,
    name: trimmed,
    icon: icon || '🏷️',
    color: PALETTE[all.length % PALETTE.length],
    slug: null,
    sort_order: Math.max(0, ...all.map((c) => c.sort_order)) + 1,
    archived_at: null,
    updated_at: now,
    _pending: 1,
  };
  await db.categories.put(category);
  void sync.syncNow();
  return category;
}

export async function updateCategory(id: string, patch: Partial<Pick<Category, 'name' | 'icon' | 'archived_at'>>) {
  const current = await db.categories.get(id);
  if (!current) throw new Error('Categoria não encontrada.');
  if (patch.name !== undefined) {
    patch.name = patch.name.trim();
    await assertUniqueName(current.family_id, patch.name, id);
  }
  await db.categories.put({ ...current, ...patch, updated_at: new Date().toISOString(), _pending: 1 });
  void sync.syncNow();
}

async function assertUniqueName(familyId: string, name: string, ignoreId?: string) {
  if (!name) throw new Error('Digite um nome para a categoria.');
  if (name.length > 40) throw new Error('Use no máximo 40 caracteres.');
  const all = await db.categories.where('family_id').equals(familyId).toArray();
  if (all.some((c) => c.id !== ignoreId && c.name.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'))) {
    throw new Error('Já existe uma categoria com esse nome.');
  }
}
