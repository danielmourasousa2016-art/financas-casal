import { supabase } from './supabase';
import { addDays } from './dates';
import type { BillItem } from './bills';
import type { Category, Expense, PaymentMethod } from './types';

/**
 * Pagamentos que vieram do banco (Open Finance) e esperam conferência.
 * Só viram gasto quando a pessoa confirma. Esta parte precisa de internet.
 */
export interface BankTransaction {
  id: string;
  bank: string;
  occurred_on: string;
  amount_cents: number;
  description: string;
  counterparty: string | null;
  method: 'pix' | 'debito' | 'boleto' | 'transferencia' | 'outro';
  kind: 'gasto' | 'entre_contas' | 'fatura';
  bank_category: string | null;
}

export interface BankSyncResult {
  added: number;
  found: number;
  pix: number;
  pixWithName: number;
  /** Pix em que o banco mandou o CPF ou CNPJ, mas não o nome. Falta na versão antiga da função. */
  pixDocumentOnly?: number;
  updatedAt: string | null;
  needsAttention: boolean;
}

const COLUMNS = 'id, bank, occurred_on, amount_cents, description, counterparty, method, kind, bank_category';

export async function listBankTransactions(): Promise<BankTransaction[]> {
  const { data, error } = await supabase
    .from('bank_transactions')
    .select(COLUMNS)
    .eq('status', 'novo')
    .order('occurred_on', { ascending: false })
    .limit(500);
  if (error) throw error;
  return (data ?? []) as BankTransaction[];
}

export async function setBankStatus(id: string, status: 'novo' | 'lancado' | 'ignorado'): Promise<void> {
  const { error } = await supabase.from('bank_transactions').update({ status }).eq('id', id);
  if (error) throw error;
}

const MESSAGES: Record<string, string> = {
  NAO_AUTENTICADO: 'Sua sessão expirou. Entre novamente.',
  NAO_E_DONO: 'Este login não é o da pessoa que conectou o banco.',
  SEM_FAMILIA: 'Você ainda não faz parte de uma família.',
  FALTA_TABELA: 'Falta rodar o SQL do Open Finance no Supabase.',
  PLUGGY_CHAVE: 'A Pluggy recusou a chave. Confira o Client ID e o Client Secret nos segredos do Supabase.',
  PLUGGY_CONEXAO: 'A conexão com o banco não foi encontrada. Confira o PLUGGY_ITEM_IDS nos segredos do Supabase.',
  PLUGGY_FORA: 'A Pluggy não respondeu agora. Tente de novo mais tarde.',
};

export function bankErrorMessage(code: string): string {
  if (MESSAGES[code]) return MESSAGES[code];
  if (code.startsWith('FALTA_')) return `Falta o segredo ${code.slice(6)} no Supabase.`;
  return 'Não foi possível buscar os pagamentos. Tente de novo.';
}

/** Pede ao servidor para buscar novos pagamentos no banco. */
export async function syncBank(): Promise<BankSyncResult> {
  const { data, error } = await supabase.functions.invoke('pluggy-sync', { method: 'POST' });
  if (!error) return data as BankSyncResult;
  const response = (error as { context?: unknown }).context;
  if (response instanceof Response) {
    if (response.status === 404) throw new Error('A função pluggy-sync ainda não foi criada no Supabase.');
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(bankErrorMessage(body?.error ?? ''));
  }
  // Sem resposta legível: ou o aparelho está sem internet, ou a função não existe com esse nome (ou não iniciou).
  if (navigator.onLine) throw new Error('A função pluggy-sync não respondeu. Confira no Supabase se ela foi publicada com esse nome exato.');
  throw new Error('Sem conexão. Tente de novo quando a internet voltar.');
}

export function bankTitle(t: BankTransaction): string {
  return t.counterparty ?? { pix: 'Pix', debito: 'Compra no débito', boleto: 'Boleto', transferencia: 'Transferência', outro: t.description }[t.method];
}

/** As primeiras buscas gravaram o nome do conector no lugar do banco: nesse caso, não mostra nada. */
export function bankLabel(t: Pick<BankTransaction, 'bank'>): string {
  return /^(meu\s?pluggy|banco)$/i.test(t.bank) ? '' : t.bank;
}

export function bankPayment(t: BankTransaction): PaymentMethod | null {
  return t.method === 'pix' ? 'pix' : t.method === 'debito' ? 'debito' : null;
}

/** Categoria da Pluggy (prefixo do código) -> categoria do app. O prefixo mais longo vale. */
const BANK_CATEGORIES: [string, string][] = [
  ['0701', 'contas'], ['0702', 'educacao'], ['0703', 'saude'], ['0704', 'lazer'],
  ['0803', 'pets'], ['0804', 'vestuario'],
  ['0901', 'lazer'], ['09', 'assinaturas'],
  ['10', 'mercado'], ['11', 'restaurantes'],
  ['12', 'lazer'], ['1702', 'contas'], ['17', 'moradia'],
  ['18', 'saude'], ['19', 'transporte'], ['21', 'lazer'],
];

export function bankCategory(t: BankTransaction, categories: Category[]): Category | undefined {
  const slug = BANK_CATEGORIES.filter(([prefix]) => t.bank_category?.startsWith(prefix)).sort((a, b) => b[0].length - a[0].length)[0]?.[1];
  return slug ? categories.find((c) => c.slug === slug && !c.archived_at) : undefined;
}

/** Gasto de mesmo valor, lançado à mão até 3 dias antes ou depois: provavelmente é o mesmo. */
export function possibleDuplicate(t: BankTransaction, expenses: Expense[]): Expense | undefined {
  const from = addDays(t.occurred_on, -3);
  const to = addDays(t.occurred_on, 3);
  return expenses.find((e) => e.id !== t.id && !e.deleted_at && e.amount_cents === t.amount_cents && e.spent_on >= from && e.spent_on <= to);
}

/** Conta recorrente em aberto com valor parecido (até 15% de diferença). A mais próxima vem primeiro. */
export function matchingBill(t: BankTransaction, open: BillItem[]): BillItem | undefined {
  const diff = (i: BillItem) => Math.abs(i.bill.amount_cents - t.amount_cents);
  return open.filter((i) => diff(i) <= i.bill.amount_cents * 0.15).sort((a, b) => diff(a) - diff(b))[0];
}
