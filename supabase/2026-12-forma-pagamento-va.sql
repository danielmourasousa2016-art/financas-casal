-- =====================================================================
-- Nova forma de pagamento: VA (vale-alimentação)
-- Cole este arquivo inteiro no SQL Editor do Supabase e clique em Run.
-- Pode rodar de novo sem problema: não apaga nenhum lançamento.
-- =====================================================================

begin;

-- Gastos
alter table public.expenses drop constraint if exists expenses_payment_method_check;
alter table public.expenses add constraint expenses_payment_method_check
  check (payment_method in ('pix', 'dinheiro', 'debito', 'credito', 'va'));

-- Contas recorrentes (se a tabela ainda não existir, esta parte é ignorada)
alter table if exists public.recurring_bills drop constraint if exists recurring_bills_payment_method_check;
alter table if exists public.recurring_bills add constraint recurring_bills_payment_method_check
  check (payment_method in ('pix', 'dinheiro', 'debito', 'credito', 'va'));

commit;
