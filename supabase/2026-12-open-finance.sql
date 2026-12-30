-- =====================================================================
-- Pagamentos do banco para conferir (Open Finance)
-- Cole este arquivo inteiro no SQL Editor do Supabase e clique em Run.
-- Pode rodar de novo sem problema: não apaga nada.
-- =====================================================================

create table if not exists public.bank_transactions (
  id            uuid primary key,             -- ID do lançamento na Pluggy (evita repetir)
  family_id     uuid not null references public.families(id) on delete cascade,
  owner_id      uuid not null references auth.users(id) on delete cascade,
  bank          text not null check (char_length(bank) between 1 and 60),
  occurred_on   date not null,
  amount_cents  integer not null check (amount_cents > 0 and amount_cents <= 100000000),
  description   text not null check (char_length(description) between 1 and 140),
  counterparty  text check (char_length(counterparty) between 1 and 140),
  method        text not null check (method in ('pix', 'debito', 'boleto', 'transferencia', 'outro')),
  kind          text not null default 'gasto' check (kind in ('gasto', 'entre_contas', 'fatura')),
  bank_category text,
  status        text not null default 'novo' check (status in ('novo', 'lancado', 'ignorado')),
  created_at    timestamptz not null default now()
);
create index if not exists bank_transactions_owner_idx
  on public.bank_transactions(owner_id, status, occurred_on desc);

-- Segurança: só a dona da conta vê o próprio extrato. A outra pessoa da
-- família vê apenas o que for confirmado como gasto.
alter table public.bank_transactions enable row level security;
drop policy if exists bank_transactions_select on public.bank_transactions;
create policy bank_transactions_select on public.bank_transactions for select to authenticated
  using (owner_id = auth.uid());
drop policy if exists bank_transactions_insert on public.bank_transactions;
create policy bank_transactions_insert on public.bank_transactions for insert to authenticated
  with check (owner_id = auth.uid() and public.is_family_member(family_id));
drop policy if exists bank_transactions_update on public.bank_transactions;
create policy bank_transactions_update on public.bank_transactions for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- O app só pode mudar a situação (lançado ou ignorado), nunca o valor ou a data.
revoke all on public.bank_transactions from anon, authenticated;
grant select, insert on public.bank_transactions to authenticated;
grant update (status) on public.bank_transactions to authenticated;
