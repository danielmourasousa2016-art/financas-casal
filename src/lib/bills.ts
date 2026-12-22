import { formatDate } from './format';
import type { Expense, RecurringBill } from './types';

/**
 * Contas recorrentes. Uma conta paga vira um gasto comum, com um ID calculado a partir da
 * conta e do mês. Assim ela nunca conta duas vezes (ou está "a pagar", ou está nos gastos)
 * e, se os dois celulares marcarem a mesma conta como paga, continua sendo um gasto só.
 * Meses são textos no formato AAAA-MM.
 */

export type BillStatus = 'paga' | 'pulada' | 'atrasada' | 'a_pagar';

export interface BillItem {
  bill: RecurringBill;
  month: string;
  /** Vencimento no mês, AAAA-MM-DD. */
  dueOn: string;
  status: BillStatus;
  /** O gasto lançado, quando a conta já foi paga. */
  expense?: Expense;
}

export function monthOf(iso: string): string {
  return iso.slice(0, 7);
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

/** Vencimento no mês. Dia 31 em mês mais curto vira o último dia do mês. */
export function dueDate(month: string, day: number): string {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${month}-${String(Math.min(day, last)).padStart(2, '0')}`;
}

/** ID do gasto que paga esta conta neste mês: sempre o mesmo em qualquer celular. */
export function billExpenseId(billId: string, month: string): string {
  const [y, m] = month.split('-').map(Number);
  const tail = (parseInt(billId.slice(24), 16) + y * 12 + m) % 2 ** 48;
  return billId.slice(0, 24) + tail.toString(16).padStart(12, '0');
}

/** Situação de cada conta no mês, por ordem de vencimento. */
export function billsOfMonth(bills: RecurringBill[], expenses: Expense[], month: string, today: string): BillItem[] {
  const byId = new Map(expenses.filter((e) => !e.deleted_at).map((e) => [e.id, e]));
  return bills
    .filter((b) => !b.deleted_at && b.start_month <= month)
    .map((bill): BillItem => {
      const dueOn = dueDate(month, bill.due_day);
      const expense = byId.get(billExpenseId(bill.id, month));
      const status: BillStatus = expense
        ? 'paga'
        : bill.skipped_months.includes(month)
          ? 'pulada'
          : dueOn < today
            ? 'atrasada'
            : 'a_pagar';
      return { bill, month, dueOn, status, expense };
    })
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn) || a.bill.description.localeCompare(b.bill.description, 'pt-BR'));
}

export function isOpen(item: BillItem): boolean {
  return item.status === 'atrasada' || item.status === 'a_pagar';
}

/** O que falta pagar agora: contas deste mês e as que ficaram do mês passado. */
export function openBills(bills: RecurringBill[], expenses: Expense[], today: string): BillItem[] {
  const month = monthOf(today);
  return [addMonths(month, -1), month].flatMap((m) => billsOfMonth(bills, expenses, m, today)).filter(isOpen);
}

/** Total das contas em aberto (as pagas já estão nos gastos). */
export function openCents(items: BillItem[]): number {
  return items.filter(isOpen).reduce((acc, i) => acc + i.bill.amount_cents, 0);
}

function daysUntil(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** Atrasada ou vencendo nos próximos 3 dias. */
export function needsAttention(item: BillItem, today: string): boolean {
  return isOpen(item) && daysUntil(today, item.dueOn) <= 3;
}

/** "Vence hoje", "Venceu em 05/12/2026"... */
export function dueLabel(item: BillItem, today: string): string {
  if (item.expense) return `Paga em ${formatDate(item.expense.spent_on)}`;
  if (item.status === 'pulada') return 'Pulada neste mês';
  const days = daysUntil(today, item.dueOn);
  if (days < 0) return `Venceu em ${formatDate(item.dueOn)}`;
  if (days === 0) return 'Vence hoje';
  if (days === 1) return 'Vence amanhã';
  return `Vence em ${formatDate(item.dueOn)}`;
}
