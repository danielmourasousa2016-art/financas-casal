import { describe, expect, it, vi } from 'vitest';
import { bankName, handle, localDate, toRow, type PluggyTransaction } from '../../supabase/functions/pluggy-sync/index';
import { bankCategory, bankErrorMessage, bankLabel, matchingBill, possibleDuplicate, type BankTransaction } from './bank';
import type { BillItem } from './bills';
import type { Category, Expense } from './types';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const base: PluggyTransaction = { id: U(1), description: 'PIX ENVIADO', amount: -18, date: '2026-12-30T15:00:00.000Z', type: 'DEBIT', status: 'POSTED' };
const row = (extra: Partial<PluggyTransaction> = {}) => toRow({ ...base, ...extra }, 'Caixa', 'f', 'u');

describe('conversão dos lançamentos do banco', () => {
  it('converte um Pix para centavos positivos', () => {
    expect(row()).toMatchObject({ amount_cents: 1800, occurred_on: '2026-12-30', method: 'pix', kind: 'gasto', counterparty: null });
    expect(row({ amount: -849.06 })?.amount_cents).toBe(84906);
  });
  it('usa o dia de São Paulo', () => {
    expect(localDate('2026-12-31T01:30:00.000Z')).toBe('2026-12-30');
    expect(localDate('2026-12-31T00:00:00.000Z')).toBe('2026-12-31');
  });
  it('deixa de fora entradas e lançamentos não concluídos', () => {
    expect(row({ type: 'CREDIT', amount: 100 })).toBeNull();
    expect(row({ status: 'PENDING' })).toBeNull();
  });
  it('acha o nome de quem recebeu', () => {
    expect(row({ paymentData: { receiver: { name: 'Padaria Boa' } } })?.counterparty).toBe('Padaria Boa');
    expect(row({ description: 'Transferência enviada pelo Pix|LOJA X' })).toMatchObject({ counterparty: 'LOJA X', description: 'Transferência enviada pelo Pix' });
  });
  it('separa transferências entre contas próprias e faturas', () => {
    expect(row({ categoryId: '04000000' })?.kind).toBe('entre_contas');
    const me = { documentNumber: { value: '111.222.333-44' } };
    expect(row({ paymentData: { payer: me, receiver: { documentNumber: { value: '11122233344' } } } })?.kind).toBe('entre_contas');
    expect(row({ categoryId: '05100000' })?.kind).toBe('fatura');
  });
  it('reconhece débito, boleto e transferência', () => {
    expect(row({ description: 'COMPRA CARTAO DEBITO' })?.method).toBe('debito');
    expect(row({ description: 'PAGAMENTO DE BOLETO' })?.method).toBe('boleto');
    expect(row({ description: 'ENVIO TRANSF INTERNET TEV' })?.method).toBe('transferencia');
  });
});

describe('função pluggy-sync', () => {
  const env = {
    SUPABASE_URL: 'https://app.test', PLUGGY_CLIENT_ID: 'id', PLUGGY_CLIENT_SECRET: 'segredo',
    PLUGGY_ITEM_IDS: U(9), PLUGGY_OWNER_EMAIL: 'Dono@Exemplo.com',
  };
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
  const request = () => new Request('https://app.test/functions/v1/pluggy-sync', { method: 'POST', headers: { authorization: 'Bearer t', apikey: 'k' } });

  function server(email = 'dono@exemplo.com') {
    const saved = new Map<string, unknown>();
    const urls: string[] = [];
    const fn = vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input);
      urls.push(url);
      if (url.endsWith('/auth/v1/user')) return json({ id: U(5), email });
      if (url.includes('/profiles?')) return json([{ family_id: U(6) }]);
      if (url.endsWith('pluggy.ai/auth')) return json({ apiKey: 'chave' });
      if (url.includes('/items/')) return json({ message: 'sem acesso' }, 403);
      if (url.includes('/accounts?')) return json({ results: [{ id: U(7), type: 'BANK', name: 'CAIXA' }, { id: U(8), type: 'CREDIT', name: 'Cartão' }] });
      if (url.includes('/v2/transactions') && url.includes('after=')) return json({ results: [{ ...base, id: U(2), paymentData: { receiver: { name: 'Loja' } } }], next: null });
      if (url.includes('/v2/transactions')) return json({ results: [base], next: `?accountId=${U(7)}&after=abc` });
      if (url.includes('/bank_transactions?') && init?.method === 'POST') {
        const added = (JSON.parse(String(init.body)) as { id: string }[]).filter((r) => !saved.has(r.id));
        added.forEach((r) => saved.set(r.id, r));
        return json(added.map((r) => ({ id: r.id })), 201);
      }
      if (url.includes('/bank_transactions?')) return json([]);
      throw new Error(`endereço inesperado: ${url}`);
    });
    return { fn: fn as unknown as typeof fetch, saved, urls };
  }

  it('lê todas as páginas, ignora o cartão e não repete na segunda busca', async () => {
    const s = server();
    const now = new Date('2026-12-30T21:00:00Z');
    const first = await handle(request(), env, s.fn, now);
    expect(await first.json()).toEqual({ added: 2, found: 2, pix: 2, pixWithName: 1, pixDocumentOnly: 0, updatedAt: null, needsAttention: false });
    expect(s.urls.some((u) => u.includes('dateFrom=2026-12-18'))).toBe(true);
    expect(s.urls.some((u) => u.includes(`accountId=${U(8)}`))).toBe(false);
    expect((await (await handle(request(), env, s.fn, now)).json()).added).toBe(0);
  });
  it('passado o primeiro mês, volta a buscar só os últimos dias', async () => {
    const s = server();
    await handle(request(), env, s.fn, new Date('2027-03-10T15:00:00Z'));
    expect(s.urls.some((u) => u.includes('dateFrom=2027-03-03'))).toBe(true);
  });
  it('busca o nome da empresa pelo CNPJ e nunca envia CPF', async () => {
    const s = server();
    const asked: string[] = [];
    const to = (n: number, value: string) => ({ ...base, id: U(n), paymentData: { receiver: { documentNumber: { value } } } });
    const fn = (async (input: unknown, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('brasilapi')) {
        asked.push(url);
        return url.endsWith('/11222333000181') ? json({ nome_fantasia: '', razao_social: 'PADARIA BOA LTDA' }) : json({}, 404);
      }
      if (url.includes('/v2/transactions'))
        return json({ results: [to(11, '11.222.333/0001-81'), to(12, '11.222.333/0001-81'), to(13, '111.222.333-44'), to(14, '99.999.999/0001-99')], next: null });
      return s.fn(input as string, init);
    }) as unknown as typeof fetch;
    const result = await (await handle(request(), env, fn)).json();
    expect(result).toMatchObject({ added: 4, pixWithName: 2, pixDocumentOnly: 2 });
    expect(s.saved.get(U(12))).toMatchObject({ counterparty: 'PADARIA BOA LTDA' });
    expect(s.saved.get(U(13))).toMatchObject({ counterparty: null });
    expect(asked.map((u) => u.split('/').pop()).sort()).toEqual(['11222333000181', '99999999000199']);
  });
  it('recusa outro login sem consultar a Pluggy', async () => {
    const s = server('outra@pessoa.com');
    const res = await handle(request(), env, s.fn);
    expect([res.status, await res.json()]).toEqual([403, { error: 'NAO_E_DONO' }]);
    expect(s.urls.some((u) => u.includes('pluggy.ai'))).toBe(false);
  });
  it('avisa qual segredo falta', async () => {
    const res = await handle(request(), { ...env, PLUGGY_CLIENT_SECRET: '' }, server().fn);
    expect(await res.json()).toEqual({ error: 'FALTA_PLUGGY_CLIENT_SECRET' });
    expect(bankErrorMessage('FALTA_PLUGGY_CLIENT_SECRET')).toContain('PLUGGY_CLIENT_SECRET');
  });
});

describe('ajuda para conferir', () => {
  const t: BankTransaction = { id: 't', bank: 'Caixa', occurred_on: '2026-12-28', amount_cents: 84906, description: 'PAGAMENTO PIX', counterparty: null, method: 'pix', kind: 'gasto', bank_category: '17020002' };
  it('sugere a categoria informada pelo banco', () => {
    const cats = ['moradia', 'contas'].map((slug) => ({ id: slug, slug, archived_at: null }) as Category);
    expect(bankCategory(t, cats)?.id).toBe('contas');
    expect(bankCategory({ ...t, bank_category: '05070000' }, cats)).toBeUndefined();
  });
  it('avisa quando o gasto parece já lançado', () => {
    const e = { id: 'e', amount_cents: 84906, spent_on: '2026-12-30', deleted_at: null } as Expense;
    expect(possibleDuplicate(t, [e])?.id).toBe('e');
    expect(possibleDuplicate(t, [{ ...e, spent_on: '2027-01-02' }])).toBeUndefined();
    expect(possibleDuplicate(t, [{ ...e, amount_cents: 84900 }])).toBeUndefined();
  });
  it('liga à conta recorrente de valor mais próximo', () => {
    const item = (id: string, amount_cents: number) => ({ bill: { id, amount_cents } }) as BillItem;
    expect(matchingBill(t, [item('a', 90000), item('b', 85000), item('c', 20000)])?.bill.id).toBe('b');
    expect(matchingBill(t, [item('c', 20000)])).toBeUndefined();
  });
});

describe('nome do banco', () => {
  const account = (transferNumber?: string) => ({ bankData: transferNumber ? { transferNumber } : null });
  it('usa o código do banco, porque o conector pessoal se chama MeuPluggy', () => {
    expect(bankName(account('104/0001/12345-6'), 'MeuPluggy')).toBe('Caixa');
    expect(bankName(account('260/0001/12345-6'), 'MeuPluggy')).toBe('Nubank');
    expect(bankName(account('999/0001/1'), 'MeuPluggy')).toBe('Banco');
    expect(bankName(account(), 'MeuPluggy')).toBe('Banco');
    expect(bankName(account(), 'Banco X')).toBe('Banco X');
  });
  it('não mostra o nome do conector nos pagamentos já gravados', () => {
    expect(bankLabel({ bank: 'MeuPluggy' })).toBe('');
    expect(bankLabel({ bank: 'Caixa' })).toBe('Caixa');
  });
});
