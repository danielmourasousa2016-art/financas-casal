import { formatMoney, formatPercent } from './format';
import { inRange, previousRange, type DateRange } from './dates';
import type { Expense, Income } from './types';

export interface ReportFilters {
  range: DateRange;
  /** IDs de quem gastou; vazio = todos. */
  people: string[];
  /** IDs de categoria; vazio = todas. */
  categories: string[];
}

export interface NamedRef {
  id: string;
  name: string;
  color?: string;
}

export interface CategoryLine {
  categoryId: string;
  name: string;
  color: string;
  totalCents: number;
  count: number;
  /** Percentual do total (0 a 100). */
  percent: number;
}

export interface PersonLine {
  userId: string;
  name: string;
  totalCents: number;
  count: number;
  percent: number;
}

export interface Report {
  filters: ReportFilters;
  previousRange: DateRange;
  totalCents: number;
  count: number;
  previousTotalCents: number;
  /** Diferença em centavos em relação ao período anterior equivalente. */
  diffCents: number;
  /** Variação percentual; null quando o período anterior não teve gastos. */
  diffPercent: number | null;
  byCategory: CategoryLine[];
  byPerson: PersonLine[];
  top5: Expense[];
  expenses: Expense[];
  /**
   * Entradas do período (salário etc.). null quando não se aplica:
   * entradas não foram informadas ou o relatório está filtrado por categoria de gasto.
   */
  incomeCents: number | null;
  /** Entradas menos gastos no período; null nos mesmos casos de incomeCents. */
  balanceCents: number | null;
  incomes: Income[];
  summary: string[];
}

/** Gastos válidos (não excluídos) que passam pelos filtros de pessoa e categoria, dentro do intervalo. */
export function filterExpenses(all: Expense[], range: DateRange, people: string[], categories: string[]): Expense[] {
  return all.filter(
    (e) =>
      !e.deleted_at &&
      inRange(e.spent_on, range) &&
      (people.length === 0 || people.includes(e.spent_by)) &&
      (categories.length === 0 || categories.includes(e.category_id)),
  );
}

/** Entradas válidas dentro do intervalo, opcionalmente só de algumas pessoas. */
export function filterIncomes(all: Income[], range: DateRange, people: string[] = []): Income[] {
  return all.filter(
    (i) => !i.deleted_at && inRange(i.received_on, range) && (people.length === 0 || people.includes(i.received_by)),
  );
}

/** Resumo do mês/período: entradas, gastos e saldo. */
export function balance(expenses: Expense[], incomes: Income[], range: DateRange) {
  const incomeCents = sumCents(filterIncomes(incomes, range));
  const expenseCents = sumCents(filterExpenses(expenses, range, [], []));
  return { incomeCents, expenseCents, balanceCents: incomeCents - expenseCents };
}

export function sumCents(list: { amount_cents: number }[]): number {
  return list.reduce((acc, e) => acc + e.amount_cents, 0);
}

function pct(part: number, total: number): number {
  return total === 0 ? 0 : (part / total) * 100;
}

/** Ordena do mais recente para o mais antigo (data do gasto e, no mesmo dia, hora de criação). */
export function sortByDateDesc(list: Expense[]): Expense[] {
  return [...list].sort((a, b) =>
    a.spent_on === b.spent_on ? b.created_at.localeCompare(a.created_at) : b.spent_on.localeCompare(a.spent_on),
  );
}

export function buildReport(
  all: Expense[],
  filters: ReportFilters,
  categories: NamedRef[],
  people: NamedRef[],
  allIncomes?: Income[],
): Report {
  const withIncomes = allIncomes !== undefined && filters.categories.length === 0;
  const incomes = withIncomes
    ? [...filterIncomes(allIncomes, filters.range, filters.people)].sort((a, b) =>
        a.received_on === b.received_on ? b.created_at.localeCompare(a.created_at) : b.received_on.localeCompare(a.received_on),
      )
    : [];
  const expenses = sortByDateDesc(filterExpenses(all, filters.range, filters.people, filters.categories));
  const prevRange = previousRange(filters.range);
  const previous = filterExpenses(all, prevRange, filters.people, filters.categories);

  const totalCents = sumCents(expenses);
  const previousTotalCents = sumCents(previous);
  const diffCents = totalCents - previousTotalCents;
  const diffPercent = previousTotalCents === 0 ? null : (diffCents / previousTotalCents) * 100;

  const catMap = new Map<string, { total: number; count: number }>();
  const personMap = new Map<string, { total: number; count: number }>();
  for (const e of expenses) {
    const c = catMap.get(e.category_id) ?? { total: 0, count: 0 };
    c.total += e.amount_cents;
    c.count += 1;
    catMap.set(e.category_id, c);
    const p = personMap.get(e.spent_by) ?? { total: 0, count: 0 };
    p.total += e.amount_cents;
    p.count += 1;
    personMap.set(e.spent_by, p);
  }

  const byCategory: CategoryLine[] = [...catMap.entries()]
    .map(([categoryId, v]) => {
      const ref = categories.find((c) => c.id === categoryId);
      return {
        categoryId,
        name: ref?.name ?? 'Sem categoria',
        color: ref?.color ?? '#94a3b8',
        totalCents: v.total,
        count: v.count,
        percent: pct(v.total, totalCents),
      };
    })
    .sort((a, b) => b.totalCents - a.totalCents || a.name.localeCompare(b.name, 'pt-BR'));

  const byPerson: PersonLine[] = [...personMap.entries()]
    .map(([userId, v]) => ({
      userId,
      name: people.find((p) => p.id === userId)?.name ?? 'Pessoa removida',
      totalCents: v.total,
      count: v.count,
      percent: pct(v.total, totalCents),
    }))
    .sort((a, b) => b.totalCents - a.totalCents);

  const top5 = [...expenses]
    .sort((a, b) => b.amount_cents - a.amount_cents || b.spent_on.localeCompare(a.spent_on))
    .slice(0, 5);

  const report: Report = {
    filters,
    previousRange: prevRange,
    totalCents,
    count: expenses.length,
    previousTotalCents,
    diffCents,
    diffPercent,
    byCategory,
    byPerson,
    top5,
    expenses,
    incomeCents: null,
    balanceCents: null,
    incomes,
    summary: [],
  };
  if (withIncomes) {
    report.incomeCents = sumCents(incomes);
    report.balanceCents = report.incomeCents - totalCents;
  }
  report.summary = buildSummary(report);
  return report;
}

/** Resumo curto em texto, em português. */
export function buildSummary(r: Report): string[] {
  const lines: string[] = [];
  if (r.incomeCents !== null && r.balanceCents !== null && (r.incomeCents > 0 || r.count > 0)) {
    const saldo =
      r.balanceCents >= 0
        ? `sobraram ${formatMoney(r.balanceCents)}`
        : `faltaram ${formatMoney(Math.abs(r.balanceCents))} (gastaram mais do que entrou)`;
    lines.push(`Entradas: ${formatMoney(r.incomeCents)}. Gastos: ${formatMoney(r.totalCents)}. Saldo: ${saldo}.`);
  }
  if (r.count === 0) return [...lines, 'Nenhum gasto encontrado neste período com os filtros escolhidos.'];
  lines.push(`Total gasto: ${formatMoney(r.totalCents)} em ${r.count} ${r.count === 1 ? 'lançamento' : 'lançamentos'}.`);
  const top = r.byCategory[0];
  if (top) {
    lines.push(`O maior gasto foi com ${top.name}: ${formatMoney(top.totalCents)}, ${formatPercent(top.percent, 0)} do total.`);
  }
  if (r.diffPercent === null) {
    lines.push('Não houve gastos no período anterior equivalente para comparar.');
  } else if (r.diffCents === 0) {
    lines.push('O total foi igual ao do período anterior equivalente.');
  } else {
    const dir = r.diffCents > 0 ? 'a mais' : 'a menos';
    lines.push(
      `Foram ${formatMoney(Math.abs(r.diffCents))} ${dir} que no período anterior equivalente (${formatPercent(Math.abs(r.diffPercent), 0)}).`,
    );
  }
  if (r.byPerson.length > 1) {
    lines.push(
      `Por pessoa: ${r.byPerson.map((p) => `${p.name} ${formatMoney(p.totalCents)} (${formatPercent(p.percent, 0)})`).join('; ')}.`,
    );
  }
  const biggest = r.top5[0];
  if (biggest) lines.push(`O maior lançamento individual foi "${biggest.description}" (${formatMoney(biggest.amount_cents)}).`);
  return lines;
}
