export type PaymentMethod = 'pix' | 'dinheiro' | 'debito' | 'credito' | 'va';

export type CategorySource = 'regra_aprendida' | 'dicionario' | 'ia' | 'padrao' | 'manual';

/** 0 = sincronizado com o servidor, 1 = alteração local ainda não enviada. */
export type PendingFlag = 0 | 1;

export interface Family {
  id: string;
  name: string;
  created_by: string;
  created_at: string;
}

export interface Profile {
  user_id: string;
  family_id: string | null;
  display_name: string;
}

export interface Category {
  id: string;
  family_id: string;
  name: string;
  icon: string;
  color: string;
  slug: string | null;
  sort_order: number;
  archived_at: string | null;
  updated_at: string;
  _pending?: PendingFlag;
}

export interface Expense {
  id: string;
  family_id: string;
  amount_cents: number;
  description: string;
  /** Data do gasto no formato AAAA-MM-DD (fuso America/Sao_Paulo). */
  spent_on: string;
  spent_by: string;
  category_id: string;
  payment_method: PaymentMethod | null;
  category_source: CategorySource;
  created_by: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  _pending?: PendingFlag;
}

/** Conta que se repete todo mês. Ao ser paga, vira um gasto comum (veja bills.ts). */
export interface RecurringBill {
  id: string;
  family_id: string;
  description: string;
  /** Valor previsto; o valor real é confirmado ao pagar. */
  amount_cents: number;
  due_day: number;
  /** Primeiro mês da conta, AAAA-MM. */
  start_month: string;
  /** Meses (AAAA-MM) em que a conta não deve ser cobrada. */
  skipped_months: string[];
  category_id: string;
  payment_method: PaymentMethod | null;
  paid_by: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  _pending?: PendingFlag;
}

export type IncomeKind = 'salario' | 'extra' | 'beneficio' | 'rendimento' | 'outros';

export interface Income {
  id: string;
  family_id: string;
  amount_cents: number;
  description: string;
  /** Data em que o dinheiro entrou, no formato AAAA-MM-DD (fuso America/Sao_Paulo). */
  received_on: string;
  received_by: string;
  kind: IncomeKind;
  created_by: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  _pending?: PendingFlag;
}

export const INCOME_KINDS: { value: IncomeKind; label: string; icon: string }[] = [
  { value: 'salario', label: 'Salário', icon: '💼' },
  { value: 'extra', label: 'Renda extra', icon: '🛠️' },
  { value: 'beneficio', label: 'Benefício', icon: '🎁' },
  { value: 'rendimento', label: 'Rendimento', icon: '📈' },
  { value: 'outros', label: 'Outros', icon: '💰' },
];

export function incomeKind(k: IncomeKind | null | undefined) {
  return INCOME_KINDS.find((i) => i.value === k) ?? INCOME_KINDS[INCOME_KINDS.length - 1];
}

export interface CategoryRule {
  id: string;
  family_id: string;
  pattern: string;
  category_id: string;
  hits: number;
  updated_at: string;
  _pending?: PendingFlag;
}

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'pix', label: 'Pix' },
  { value: 'dinheiro', label: 'Dinheiro' },
  { value: 'debito', label: 'Débito' },
  { value: 'credito', label: 'Crédito' },
  { value: 'va', label: 'VA' },
];

export function paymentLabel(p: PaymentMethod | null | undefined): string {
  return PAYMENT_METHODS.find((m) => m.value === p)?.label ?? '';
}
