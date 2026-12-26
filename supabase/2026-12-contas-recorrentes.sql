-- =====================================================================
-- Contas recorrentes (aluguel, internet, assinaturas etc.)
-- Cole este arquivo inteiro no SQL Editor do Supabase e clique em Run.
-- Pode rodar de novo sem problema: não apaga nada.
-- =====================================================================

create table if not exists public.recurring_bills (
  id             uuid primary key,            -- gerado no celular (evita duplicar no modo offline)
  family_id      uuid not null references public.families(id) on delete cascade,
  description    text not null check (char_length(btrim(description)) between 1 and 140),
  amount_cents   integer not null check (amount_cents > 0 and amount_cents <= 100000000),
  due_day        integer not null check (due_day between 1 and 31),
  start_month    text not null check (start_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),   -- AAAA-MM
  skipped_months text[] not null default '{}',
  category_id    uuid not null references public.categories(id),
  payment_method text check (payment_method in ('pix', 'dinheiro', 'debito', 'credito', 'va')),
  paid_by        uuid not null references auth.users(id),
  created_by     uuid not null references auth.users(id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz,
  server_updated_at timestamptz not null default now()
);
create index if not exists recurring_bills_family_sync_idx on public.recurring_bills(family_id, server_updated_at);

-- Gatilhos (mesmas regras dos gastos)
drop trigger if exists recurring_bills_touch on public.recurring_bills;
create trigger recurring_bills_touch before insert on public.recurring_bills
  for each row execute function public.touch_server_updated_at();
drop trigger if exists recurring_bills_protect on public.recurring_bills;
create trigger recurring_bills_protect before update on public.recurring_bills
  for each row execute function public.protect_expense_fields();
drop trigger if exists recurring_bills_newest on public.recurring_bills;
create trigger recurring_bills_newest before update on public.recurring_bills
  for each row execute function public.keep_newest_version();

-- Segurança: só membros da família veem e alteram as contas (exclusão é lógica)
alter table public.recurring_bills enable row level security;
drop policy if exists recurring_bills_select on public.recurring_bills;
create policy recurring_bills_select on public.recurring_bills for select to authenticated
  using (public.is_family_member(family_id));
drop policy if exists recurring_bills_insert on public.recurring_bills;
create policy recurring_bills_insert on public.recurring_bills for insert to authenticated
  with check (
    public.is_family_member(family_id)
    and created_by = auth.uid()
    and exists (select 1 from public.profiles p where p.user_id = paid_by and p.family_id = recurring_bills.family_id)
    and exists (select 1 from public.categories c where c.id = category_id and c.family_id = recurring_bills.family_id)
  );
drop policy if exists recurring_bills_update on public.recurring_bills;
create policy recurring_bills_update on public.recurring_bills for update to authenticated
  using (public.is_family_member(family_id))
  with check (
    public.is_family_member(family_id)
    and exists (select 1 from public.profiles p where p.user_id = paid_by and p.family_id = recurring_bills.family_id)
    and exists (select 1 from public.categories c where c.id = category_id and c.family_id = recurring_bills.family_id)
  );

-- Permissões para o app (usuários logados)
grant select, insert, update on public.recurring_bills to authenticated;

-- Tempo real (o outro celular vê a conta em segundos)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'recurring_bills'
  ) then
    alter publication supabase_realtime add table public.recurring_bills;
  end if;
end $$;
