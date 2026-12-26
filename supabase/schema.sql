-- =====================================================================
-- Finanças do Casal: estrutura completa do banco (Supabase / Postgres)
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Pode ser executado de novo sem apagar dados (é idempotente).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------

create table if not exists public.families (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 60),
  created_by  uuid not null references auth.users(id),
  created_at  timestamptz not null default now()
);

create table if not exists public.profiles (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  family_id     uuid references public.families(id) on delete set null,
  display_name  text not null check (char_length(display_name) between 1 and 40),
  created_at    timestamptz not null default now(),
  server_updated_at timestamptz not null default now()
);
create index if not exists profiles_family_idx on public.profiles(family_id);

create table if not exists public.family_invites (
  code        text primary key,
  family_id   uuid not null references public.families(id) on delete cascade,
  created_by  uuid not null references auth.users(id),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '7 days',
  used_by     uuid references auth.users(id),
  used_at     timestamptz
);
create index if not exists invites_family_idx on public.family_invites(family_id);

create table if not exists public.categories (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null references public.families(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 40),
  icon        text not null default '🏷️',
  color       text not null default '#64748b',
  slug        text,
  sort_order  integer not null default 100,
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  server_updated_at timestamptz not null default now()
);
create unique index if not exists categories_name_uq on public.categories(family_id, lower(name));
create unique index if not exists categories_slug_uq on public.categories(family_id, slug) where slug is not null;

create table if not exists public.expenses (
  id              uuid primary key,              -- gerado no celular (evita duplicar no modo offline)
  family_id       uuid not null references public.families(id) on delete cascade,
  amount_cents    integer not null check (amount_cents > 0 and amount_cents <= 100000000),
  description     text not null check (char_length(btrim(description)) between 1 and 140),
  spent_on        date not null,
  spent_by        uuid not null references auth.users(id),
  category_id     uuid not null references public.categories(id),
  payment_method  text check (payment_method in ('pix', 'dinheiro', 'debito', 'credito', 'va')),
  category_source text not null default 'manual'
                  check (category_source in ('regra_aprendida', 'dicionario', 'ia', 'padrao', 'manual')),
  created_by      uuid not null references auth.users(id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  deleted_at      timestamptz,
  server_updated_at timestamptz not null default now()
);
create index if not exists expenses_family_date_idx on public.expenses(family_id, spent_on desc);
create index if not exists expenses_family_sync_idx on public.expenses(family_id, server_updated_at);

create table if not exists public.category_rules (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null references public.families(id) on delete cascade,
  pattern     text not null check (char_length(pattern) between 1 and 140),
  category_id uuid not null references public.categories(id) on delete cascade,
  hits        integer not null default 1,
  updated_at  timestamptz not null default now(),
  server_updated_at timestamptz not null default now(),
  unique (family_id, pattern)
);

-- ---------------------------------------------------------------------
-- Gatilhos
-- ---------------------------------------------------------------------

-- Marca a hora do servidor em toda alteração (usado pela sincronização).
create or replace function public.touch_server_updated_at()
returns trigger language plpgsql as $$
begin
  new.server_updated_at := now();
  return new;
end $$;

-- "Vale a edição mais recente": se chegar uma versão mais antiga
-- (ex.: celular que ficou offline), ela é ignorada.
create or replace function public.keep_newest_version()
returns trigger language plpgsql as $$
begin
  if new.updated_at < old.updated_at then
    return old;
  end if;
  new.server_updated_at := now();
  return new;
end $$;

-- Campos que nunca mudam depois de criados.
create or replace function public.protect_expense_fields()
returns trigger language plpgsql as $$
begin
  new.family_id  := old.family_id;
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  return new;
end $$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before insert or update on public.profiles
  for each row execute function public.touch_server_updated_at();

drop trigger if exists categories_touch on public.categories;
create trigger categories_touch before insert on public.categories
  for each row execute function public.touch_server_updated_at();
drop trigger if exists categories_newest on public.categories;
create trigger categories_newest before update on public.categories
  for each row execute function public.keep_newest_version();

drop trigger if exists rules_touch on public.category_rules;
create trigger rules_touch before insert on public.category_rules
  for each row execute function public.touch_server_updated_at();
drop trigger if exists rules_newest on public.category_rules;
create trigger rules_newest before update on public.category_rules
  for each row execute function public.keep_newest_version();

drop trigger if exists expenses_touch on public.expenses;
create trigger expenses_touch before insert on public.expenses
  for each row execute function public.touch_server_updated_at();
drop trigger if exists expenses_protect on public.expenses;
create trigger expenses_protect before update on public.expenses
  for each row execute function public.protect_expense_fields();
drop trigger if exists expenses_newest on public.expenses;
create trigger expenses_newest before update on public.expenses
  for each row execute function public.keep_newest_version();

-- Cria o perfil automaticamente quando alguém se cadastra.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id, display_name)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1))
  )
  on conflict (user_id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Funções auxiliares e de negócio
-- ---------------------------------------------------------------------

-- Família do usuário logado (usada nas regras de segurança).
create or replace function public.my_family_id()
returns uuid language sql stable security definer set search_path = public as $$
  select family_id from public.profiles where user_id = auth.uid()
$$;

create or replace function public.is_family_member(fid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select fid is not null and fid = public.my_family_id()
$$;

-- Categorias iniciais.
create or replace function public.seed_default_categories(fid uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.categories (family_id, name, icon, color, slug, sort_order) values
    (fid, 'Mercado',                '🛒', '#16a34a', 'mercado',      1),
    (fid, 'Restaurantes e Delivery','🍕', '#ea580c', 'restaurantes', 2),
    (fid, 'Moradia',                '🏠', '#0891b2', 'moradia',      3),
    (fid, 'Contas da Casa',         '💡', '#ca8a04', 'contas',       4),
    (fid, 'Transporte',             '🚗', '#2563eb', 'transporte',   5),
    (fid, 'Saúde',                  '💊', '#dc2626', 'saude',        6),
    (fid, 'Educação',               '📚', '#7c3aed', 'educacao',     7),
    (fid, 'Lazer',                  '🎉', '#db2777', 'lazer',        8),
    (fid, 'Vestuário',              '👕', '#9333ea', 'vestuario',    9),
    (fid, 'Assinaturas',            '📺', '#0d9488', 'assinaturas', 10),
    (fid, 'Pets',                   '🐾', '#a16207', 'pets',        11),
    (fid, 'Presentes',              '🎁', '#e11d48', 'presentes',   12),
    (fid, 'Outros',                 '📦', '#64748b', 'outros',      13)
  on conflict do nothing;
end $$;

create or replace function public.create_family(p_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  fid uuid;
begin
  if auth.uid() is null then
    raise exception 'NAO_AUTENTICADO';
  end if;
  if public.my_family_id() is not null then
    raise exception 'JA_TEM_FAMILIA';
  end if;
  insert into public.families (name, created_by)
  values (coalesce(nullif(btrim(p_name), ''), 'Nossa família'), auth.uid())
  returning id into fid;
  update public.profiles set family_id = fid where user_id = auth.uid();
  perform public.seed_default_categories(fid);
  return fid;
end $$;

-- pgcrypto fica no schema "extensions" no Supabase, por isso ele entra no search_path.
create or replace function public.create_invite()
returns text language plpgsql security definer set search_path = public, extensions as $$
declare
  fid uuid := public.my_family_id();
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- sem 0, O, 1, I
  new_code text;
  i int;
begin
  if fid is null then
    raise exception 'SEM_FAMILIA';
  end if;
  loop
    new_code := '';
    for i in 1..8 loop
      new_code := new_code || substr(alphabet, 1 + (get_byte(gen_random_bytes(1), 0) % length(alphabet)), 1);
    end loop;
    begin
      insert into public.family_invites (code, family_id, created_by) values (new_code, fid, auth.uid());
      exit;
    exception when unique_violation then
      -- código repetido: tenta outro
    end;
  end loop;
  return new_code;
end $$;

create or replace function public.join_family(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  inv public.family_invites%rowtype;
  clean text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if auth.uid() is null then
    raise exception 'NAO_AUTENTICADO';
  end if;
  if public.my_family_id() is not null then
    raise exception 'JA_TEM_FAMILIA';
  end if;
  select * into inv from public.family_invites where code = clean for update;
  if not found then
    raise exception 'CODIGO_INVALIDO';
  end if;
  if inv.used_at is not null then
    raise exception 'CODIGO_USADO';
  end if;
  if inv.expires_at < now() then
    raise exception 'CODIGO_EXPIRADO';
  end if;
  update public.family_invites set used_by = auth.uid(), used_at = now() where code = clean;
  update public.profiles set family_id = inv.family_id where user_id = auth.uid();
  return inv.family_id;
end $$;

revoke all on function public.create_family(text) from public, anon;
revoke all on function public.create_invite() from public, anon;
revoke all on function public.join_family(text) from public, anon;
revoke all on function public.seed_default_categories(uuid) from public, anon, authenticated;
grant execute on function public.create_family(text) to authenticated;
grant execute on function public.create_invite() to authenticated;
grant execute on function public.join_family(text) to authenticated;

-- ---------------------------------------------------------------------
-- Row Level Security: só membros da família acessam os dados
-- ---------------------------------------------------------------------

alter table public.families       enable row level security;
alter table public.profiles       enable row level security;
alter table public.family_invites enable row level security;
alter table public.categories     enable row level security;
alter table public.expenses       enable row level security;
alter table public.category_rules enable row level security;

-- families
drop policy if exists families_select on public.families;
create policy families_select on public.families for select to authenticated
  using (public.is_family_member(id));
drop policy if exists families_update on public.families;
create policy families_update on public.families for update to authenticated
  using (public.is_family_member(id)) with check (public.is_family_member(id));

-- profiles: vê o próprio perfil e os da família; edita só o nome do próprio
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (user_id = auth.uid() or public.is_family_member(family_id));
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke update on public.profiles from authenticated, anon;
grant update (display_name) on public.profiles to authenticated;

-- convites: membros veem os convites da própria família (uso só pela função join_family)
drop policy if exists invites_select on public.family_invites;
create policy invites_select on public.family_invites for select to authenticated
  using (public.is_family_member(family_id));

-- categorias: membros leem, criam e alteram (arquivar = archived_at; não há exclusão)
drop policy if exists categories_select on public.categories;
create policy categories_select on public.categories for select to authenticated
  using (public.is_family_member(family_id));
drop policy if exists categories_insert on public.categories;
create policy categories_insert on public.categories for insert to authenticated
  with check (public.is_family_member(family_id));
drop policy if exists categories_update on public.categories;
create policy categories_update on public.categories for update to authenticated
  using (public.is_family_member(family_id)) with check (public.is_family_member(family_id));

-- gastos: exclusão é lógica (deleted_at), por isso não há política de DELETE
drop policy if exists expenses_select on public.expenses;
create policy expenses_select on public.expenses for select to authenticated
  using (public.is_family_member(family_id));
drop policy if exists expenses_insert on public.expenses;
create policy expenses_insert on public.expenses for insert to authenticated
  with check (
    public.is_family_member(family_id)
    and created_by = auth.uid()
    and exists (select 1 from public.profiles p where p.user_id = spent_by and p.family_id = expenses.family_id)
    and exists (select 1 from public.categories c where c.id = category_id and c.family_id = expenses.family_id)
  );
drop policy if exists expenses_update on public.expenses;
create policy expenses_update on public.expenses for update to authenticated
  using (public.is_family_member(family_id))
  with check (
    public.is_family_member(family_id)
    and exists (select 1 from public.profiles p where p.user_id = spent_by and p.family_id = expenses.family_id)
    and exists (select 1 from public.categories c where c.id = category_id and c.family_id = expenses.family_id)
  );

-- correções aprendidas
drop policy if exists rules_select on public.category_rules;
create policy rules_select on public.category_rules for select to authenticated
  using (public.is_family_member(family_id));
drop policy if exists rules_insert on public.category_rules;
create policy rules_insert on public.category_rules for insert to authenticated
  with check (
    public.is_family_member(family_id)
    and exists (select 1 from public.categories c where c.id = category_id and c.family_id = category_rules.family_id)
  );
drop policy if exists rules_update on public.category_rules;
create policy rules_update on public.category_rules for update to authenticated
  using (public.is_family_member(family_id))
  with check (
    public.is_family_member(family_id)
    and exists (select 1 from public.categories c where c.id = category_id and c.family_id = category_rules.family_id)
  );

-- ---------------------------------------------------------------------
-- Permissões das tabelas para o app (usuários logados)
-- Projetos novos do Supabase não liberam as tabelas automaticamente.
-- O RLS acima continua decidindo quais linhas cada pessoa vê.
-- ---------------------------------------------------------------------
grant usage on schema public to authenticated;
grant select on public.families, public.profiles, public.family_invites,
  public.categories, public.expenses, public.category_rules to authenticated;
grant update (name) on public.families to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant insert, update on public.categories, public.expenses, public.category_rules to authenticated;

-- ---------------------------------------------------------------------
-- Tempo real
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['expenses', 'categories', 'category_rules', 'profiles'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;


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

-- =====================================================================
-- Contas recorrentes (aluguel, internet, assinaturas etc.)
-- Também disponível em supabase/2026-12-contas-recorrentes.sql.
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
