import { describe, expect, it } from 'vitest';
import { addMonths, billExpenseId, billsOfMonth, dueDate, dueLabel, needsAttention, openBills, openCents } from './bills';
import { sumCents } from './report';
import type { Expense, RecurringBill } from './types';

const ID = '3f2b8c1e-5d4a-4e6f-9a7b-ffffffffffff';

function bill(extra: Partial<RecurringBill> = {}): RecurringBill {
  return {
    id: ID, family_id: 'f', description: 'Aluguel', amount_cents: 150000, due_day: 10, start_month: '2026-11',
    skipped_months: [], category_id: 'moradia', payment_method: null, paid_by: 'u1', created_by: 'u1',
    created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z', deleted_at: null, ...extra,
  };
}

function payment(month: string, extra: Partial<Expense> = {}): Expense {
  return {
    id: billExpenseId(ID, month), family_id: 'f', amount_cents: 150000, description: 'Aluguel', spent_on: `${month}-10`,
    spent_by: 'u1', category_id: 'moradia', payment_method: null, category_source: 'manual', created_by: 'u1',
    created_at: `${month}-10T00:00:00Z`, updated_at: `${month}-10T00:00:00Z`, deleted_at: null, ...extra,
  };
}

describe('datas das contas', () => {
  it('dia 31 vira o último dia em meses curtos', () => {
    expect(dueDate('2027-02', 31)).toBe('2027-02-28');
    expect(dueDate('2028-02', 30)).toBe('2028-02-29');
    expect(dueDate('2026-12', 31)).toBe('2026-12-31');
  });
  it('vira o ano', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
  });
});

describe('ID do gasto da conta', () => {
  it('é um UUID válido, igual para o mesmo mês e diferente entre meses', () => {
    const ids = Array.from({ length: 60 }, (_, i) => billExpenseId(ID, addMonths('2026-01', i)));
    expect(new Set(ids).size).toBe(60);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(billExpenseId(ID, '2026-01')).toBe(ids[0]);
    expect(ids).not.toContain(ID);
  });
});

describe('situação no mês', () => {
  it('conta paga sai do "a pagar" e entra nos gastos: o total previsto não muda', () => {
    const before = billsOfMonth([bill()], [], '2026-12', '2026-12-05');
    const paid = [payment('2026-12')];
    const after = billsOfMonth([bill()], paid, '2026-12', '2026-12-05');
    expect(before[0].status).toBe('a_pagar');
    expect(after[0].status).toBe('paga');
    expect(openCents(before) + sumCents([])).toBe(openCents(after) + sumCents(paid));
  });
  it('excluir o gasto devolve a conta para "a pagar"', () => {
    const deleted = payment('2026-12', { deleted_at: '2026-12-11T00:00:00Z' });
    expect(billsOfMonth([bill()], [deleted], '2026-12', '2026-12-05')[0].status).toBe('a_pagar');
  });
  it('fica atrasada só depois do vencimento', () => {
    expect(billsOfMonth([bill()], [], '2026-12', '2026-12-10')[0].status).toBe('a_pagar');
    expect(billsOfMonth([bill()], [], '2026-12', '2026-12-11')[0].status).toBe('atrasada');
  });
  it('conta pulada, excluída ou ainda não iniciada não soma', () => {
    const items = billsOfMonth(
      [bill({ skipped_months: ['2026-12'] }), bill({ deleted_at: '2026-12-01T00:00:00Z' }), bill({ start_month: '2027-01' })],
      [], '2026-12', '2026-12-05',
    );
    expect(items.map((i) => i.status)).toEqual(['pulada']);
    expect(openCents(items)).toBe(0);
  });
});

describe('o que falta pagar', () => {
  it('traz a que ficou do mês passado junto com a deste mês', () => {
    expect(openBills([bill()], [], '2026-12-05').map((i) => i.month)).toEqual(['2026-11', '2026-12']);
    expect(openBills([bill()], [payment('2026-11')], '2026-12-05').map((i) => i.month)).toEqual(['2026-12']);
  });
  it('avisa quando está atrasada ou vence em até 3 dias', () => {
    const at = (today: string) => billsOfMonth([bill()], [], '2026-12', today)[0];
    expect(needsAttention(at('2026-12-06'), '2026-12-06')).toBe(false);
    expect(needsAttention(at('2026-12-07'), '2026-12-07')).toBe(true);
    expect(needsAttention(at('2026-12-20'), '2026-12-20')).toBe(true);
    expect(dueLabel(at('2026-12-10'), '2026-12-10')).toBe('Vence hoje');
    expect(dueLabel(at('2026-12-20'), '2026-12-20')).toBe('Venceu em 10/12/2026');
  });
});
