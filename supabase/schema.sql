create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  full_name text not null,
  role text not null check (role in ('admin', 'cashier')),
  created_by uuid references public.user_profiles(id) on delete set null,
  created_by_name text,
  created_at timestamptz not null default now()
);

create unique index if not exists user_profiles_username_lower_key
  on public.user_profiles (lower(username));

create unique index if not exists user_profiles_single_initial_account
  on public.user_profiles ((true))
  where created_by_name = 'Initial setup';

create table if not exists public.app_state (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid not null references auth.users(id)
);

alter table public.user_profiles enable row level security;
alter table public.app_state enable row level security;

create or replace function public.is_inventory_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.user_profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.needs_initial_setup()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select not exists (select 1 from public.user_profiles);
$$;

revoke all on function public.is_inventory_admin() from public;
grant execute on function public.is_inventory_admin() to authenticated;
revoke all on function public.needs_initial_setup() from public;
grant execute on function public.needs_initial_setup() to anon, authenticated;

drop policy if exists "Users can read their own profile or admins can read all" on public.user_profiles;
create policy "Users can read their own profile or admins can read all"
  on public.user_profiles
  for select
  to authenticated
  using (id = auth.uid() or public.is_inventory_admin());

drop policy if exists "Authenticated users can read shared inventory" on public.app_state;
create policy "Authenticated users can read shared inventory"
  on public.app_state
  for select
  to authenticated
  using (auth.uid() is not null);

drop policy if exists "Authenticated users can create shared inventory" on public.app_state;
create policy "Authenticated users can create shared inventory"
  on public.app_state
  for insert
  to authenticated
  with check (auth.uid() is not null and updated_by = auth.uid());

drop policy if exists "Authenticated users can update shared inventory" on public.app_state;
create policy "Authenticated users can update shared inventory"
  on public.app_state
  for update
  to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null and updated_by = auth.uid());

drop policy if exists "Authenticated users can delete shared inventory" on public.app_state;
create policy "Authenticated users can delete shared inventory"
  on public.app_state
  for delete
  to authenticated
  using (auth.uid() is not null);

grant select on public.user_profiles to authenticated;
grant select, insert, update, delete on public.app_state to authenticated;
