import { describe, expect, it } from 'vitest';
import { balance, buildReport, filterExpenses, filterIncomes, sumCents } from './report';
import { periodRange, previousRange } from './dates';
import type { Expense, Income } from './types';

let n = 0;
function exp(spent_on: string, amount_cents: number, category_id: string, spent_by = 'u1', extra: Partial<Expense> = {}): Expense {
  n += 1;
  return {
    id: `e${n}`,
    family_id: 'f',
    amount_cents,
    description: `gasto ${n}`,
    spent_on,
    spent_by,
    category_id,
    payment_method: null,
    category_source: 'manual',
    created_by: spent_by,
    created_at: `${spent_on}T12:00:00Z`,
    updated_at: `${spent_on}T12:00:00Z`,
    deleted_at: null,
    ...extra,
  };
}

const categories = [
  { id: 'mercado', name: 'Mercado', color: '#16a34a' },
  { id: 'transporte', name: 'Transporte', color: '#2563eb' },
  { id: 'lazer', name: 'Lazer', color: '#db2777' },
];
const people = [
  { id: 'u1', name: 'Daniel' },
  { id: 'u2', name: 'Ana' },
];

const data: Expense[] = [
  // dezembro/2026
  exp('2026-12-01', 125000, 'mercado', 'u1'),
  exp('2026-12-05', 33333, 'mercado', 'u2'),
  exp('2026-12-10', 10001, 'transporte', 'u2'),
  exp('2026-12-15', 7, 'lazer', 'u1'),
  exp('2026-12-31', 99999, 'transporte', 'u1'),
  exp('2026-12-20', 50000, 'lazer', 'u1', { deleted_at: '2026-12-21T00:00:00Z' }), // excluído: não conta
  // novembro/2026
  exp('2026-11-01', 100000, 'mercado', 'u1'),
  exp('2026-11-30', 50000, 'transporte', 'u2'),
  // janeiro/2027 (fora)
  exp('2027-01-01', 999999, 'mercado', 'u1'),
];

const december = periodRange('este_mes', '2026-12-19');

describe('relatório', () => {
  const r = buildReport(data, { range: december, people: [], categories: [] }, categories, people);

  it('total é igual à soma dos lançamentos do período (sem os excluídos)', () => {
    const manual = 125000 + 33333 + 10001 + 7 + 99999;
    expect(r.totalCents).toBe(manual);
    expect(r.totalCents).toBe(sumCents(r.expenses));
    expect(r.count).toBe(5);
  });

  it('soma por categoria e por pessoa batem com o total', () => {
    expect(r.byCategory.reduce((a, c) => a + c.totalCents, 0)).toBe(r.totalCents);
    expect(r.byPerson.reduce((a, p) => a + p.totalCents, 0)).toBe(r.totalCents);
  });

  it('percentuais somam 100%', () => {
    const sum = r.byCategory.reduce((a, c) => a + c.percent, 0);
    expect(sum).toBeCloseTo(100, 8);
  });

  it('ordena categorias do maior para o menor', () => {
    expect(r.byCategory.map((c) => c.categoryId)).toEqual(['mercado', 'transporte', 'lazer']);
    expect(r.byCategory[0].totalCents).toBe(158333);
  });

  it('total por pessoa', () => {
    expect(r.byPerson).toEqual([
      expect.objectContaining({ userId: 'u1', name: 'Daniel', totalCents: 125000 + 7 + 99999, count: 3 }),
      expect.objectContaining({ userId: 'u2', name: 'Ana', totalCents: 33333 + 10001, count: 2 }),
    ]);
  });

  it('5 maiores gastos em ordem decrescente', () => {
    expect(r.top5.map((e) => e.amount_cents)).toEqual([125000, 99999, 33333, 10001, 7]);
  });

  it('compara com o mês anterior inteiro', () => {
    expect(r.previousRange).toEqual({ start: '2026-11-01', end: '2026-11-30' });
    expect(r.previousTotalCents).toBe(150000);
    expect(r.diffCents).toBe(r.totalCents - 150000);
    expect(r.diffPercent).toBeCloseTo(((268340 - 150000) / 150000) * 100, 8);
  });

  it('resumo em texto no formato pedido', () => {
    expect(r.summary).toContain('O maior gasto foi com Mercado: R$ 1.583,33, 59% do total.');
    expect(r.summary[0]).toBe('Total gasto: R$ 2.683,40 em 5 lançamentos.');
  });

  it('filtra por pessoa e categoria', () => {
    const r2 = buildReport(data, { range: december, people: ['u2'], categories: ['mercado'] }, categories, people);
    expect(r2.totalCents).toBe(33333);
    expect(r2.previousTotalCents).toBe(0);
    expect(r2.diffPercent).toBeNull();
  });

  it('período sem gastos', () => {
    const r3 = buildReport(data, { range: periodRange('este_mes', '2026-06-10'), people: [], categories: [] }, categories, people);
    expect(r3.totalCents).toBe(0);
    expect(r3.byCategory).toEqual([]);
    expect(r3.summary[0]).toMatch(/Nenhum gasto/);
  });

  it('inclui os dias das pontas do período', () => {
    const list = filterExpenses(data, december, [], []);
    expect(list.some((e) => e.spent_on === '2026-12-01')).toBe(true);
    expect(list.some((e) => e.spent_on === '2026-12-31')).toBe(true);
  });

  it('não sofre erro de arredondamento com muitos centavos', () => {
    const many = Array.from({ length: 1000 }, () => exp('2026-12-02', 10, 'lazer'));
    const r4 = buildReport(many, { range: december, people: [], categories: [] }, categories, people);
    expect(r4.totalCents).toBe(10000);
  });
});

describe('períodos', () => {
  it('este mês, mês passado e este ano', () => {
    expect(periodRange('este_mes', '2026-02-10')).toEqual({ start: '2026-02-01', end: '2026-02-28' });
    expect(periodRange('mes_passado', '2026-01-10')).toEqual({ start: '2025-12-01', end: '2025-12-31' });
    expect(periodRange('este_ano', '2026-07-01')).toEqual({ start: '2026-01-01', end: '2026-12-31' });
  });
  it('período anterior equivalente', () => {
    expect(previousRange({ start: '2026-03-01', end: '2026-03-31' })).toEqual({ start: '2026-02-01', end: '2026-02-28' });
    expect(previousRange({ start: '2026-01-01', end: '2026-12-31' })).toEqual({ start: '2025-01-01', end: '2025-12-31' });
    // personalizado de 10 dias -> os 10 dias anteriores
    expect(previousRange({ start: '2026-12-11', end: '2026-12-20' })).toEqual({ start: '2026-12-01', end: '2026-12-10' });
  });
});

describe('entradas e saldo', () => {
  const inc = (received_on: string, amount_cents: number, received_by = 'u1', extra: Partial<Income> = {}): Income => ({
    id: `i${received_on}${amount_cents}${received_by}`,
    family_id: 'f',
    amount_cents,
    description: 'Salário',
    received_on,
    received_by,
    kind: 'salario',
    created_by: received_by,
    created_at: `${received_on}T12:00:00Z`,
    updated_at: `${received_on}T12:00:00Z`,
    deleted_at: null,
    ...extra,
  });
  const incomes = [
    inc('2026-12-05', 500000, 'u1'),
    inc('2026-12-10', 300000, 'u2'),
    inc('2026-11-05', 450000, 'u1'),
    inc('2026-12-11', 999900, 'u1', { deleted_at: '2026-12-12T00:00:00Z' }),
  ];
  const range = periodRange('este_mes', '2026-12-20');

  it('soma só as entradas válidas do período', () => {
    expect(sumCents(filterIncomes(incomes, range))).toBe(800000);
    expect(sumCents(filterIncomes(incomes, range, ['u2']))).toBe(300000);
  });

  it('calcula o saldo no relatório', () => {
    const r = buildReport(data, { range, people: [], categories: [] }, categories, people, incomes);
    expect(r.incomeCents).toBe(800000);
    expect(r.balanceCents).toBe(800000 - r.totalCents);
    expect(r.summary[0]).toContain('Saldo');
  });

  it('não mostra saldo quando filtrado por categoria', () => {
    const r = buildReport(data, { range, people: [], categories: ['mercado'] }, categories, people, incomes);
    expect(r.incomeCents).toBeNull();
    expect(r.balanceCents).toBeNull();
  });

  it('balance() devolve entradas, gastos e saldo', () => {
    const b = balance(data, incomes, range);
    expect(b.incomeCents).toBe(800000);
    expect(b.balanceCents).toBe(b.incomeCents - b.expenseCents);
  });
});
