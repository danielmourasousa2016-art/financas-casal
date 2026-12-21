-- =====================================================================
-- Entradas (salário, renda extra etc.)
-- Cole este arquivo inteiro no SQL Editor do Supabase e clique em Run.
-- Pode rodar de novo sem problema: não apaga nada.
-- =====================================================================

create table if not exists public.incomes (
  id           uuid primary key,              -- gerado no celular (evita duplicar no modo offline)
  family_id    uuid not null references public.families(id) on delete cascade,
  amount_cents integer not null check (amount_cents > 0 and amount_cents <= 100000000),
  description  text not null check (char_length(btrim(description)) between 1 and 140),
  received_on  date not null,
  received_by  uuid not null references auth.users(id),
  kind         text not null default 'outros'
               check (kind in ('salario', 'extra', 'beneficio', 'rendimento', 'outros')),
  created_by   uuid not null references auth.users(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  server_updated_at timestamptz not null default now()
);
create index if not exists incomes_family_date_idx on public.incomes(family_id, received_on desc);
create index if not exists incomes_family_sync_idx on public.incomes(family_id, server_updated_at);

-- Gatilhos (mesmas regras dos gastos)
drop trigger if exists incomes_touch on public.incomes;
create trigger incomes_touch before insert on public.incomes
  for each row execute function public.touch_server_updated_at();
drop trigger if exists incomes_protect on public.incomes;
create trigger incomes_protect before update on public.incomes
  for each row execute function public.protect_expense_fields();
drop trigger if exists incomes_newest on public.incomes;
create trigger incomes_newest before update on public.incomes
  for each row execute function public.keep_newest_version();

-- Segurança: só membros da família veem e lançam entradas (exclusão é lógica)
alter table public.incomes enable row level security;
drop policy if exists incomes_select on public.incomes;
create policy incomes_select on public.incomes for select to authenticated
  using (public.is_family_member(family_id));
drop policy if exists incomes_insert on public.incomes;
create policy incomes_insert on public.incomes for insert to authenticated
  with check (
    public.is_family_member(family_id)
    and created_by = auth.uid()
    and exists (select 1 from public.profiles p where p.user_id = received_by and p.family_id = incomes.family_id)
  );
drop policy if exists incomes_update on public.incomes;
create policy incomes_update on public.incomes for update to authenticated
  using (public.is_family_member(family_id))
  with check (
    public.is_family_member(family_id)
    and exists (select 1 from public.profiles p where p.user_id = received_by and p.family_id = incomes.family_id)
  );

-- Permissões para o app (usuários logados)
grant select, insert, update on public.incomes to authenticated;

-- Tempo real (o outro celular vê a entrada em segundos)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'incomes'
  ) then
    alter publication supabase_realtime add table public.incomes;
  end if;
end $$;
