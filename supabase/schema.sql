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
  updated_by uuid references auth.users(id) on delete set null
);

-- Existing installs created before this fix: allow deleting a user who has
-- app_state rows (otherwise auth.admin.deleteUser fails on the FK).
alter table public.app_state alter column updated_by drop not null;
alter table public.app_state drop constraint if exists app_state_updated_by_fkey;
alter table public.app_state
  add constraint app_state_updated_by_fkey
  foreign key (updated_by) references auth.users(id) on delete set null;

create table if not exists public.activity_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  actor_username text not null,
  actor_name text not null,
  actor_role text not null check (actor_role in ('admin', 'cashier')),
  action text not null check (action in (
    'stock_entry_updated',
    'delivery_added',
    'delivery_edited',
    'delivery_deleted',
    'item_added',
    'item_removed'
  )),
  store_key text not null,
  item_id text,
  item_name text not null,
  item_unit text not null default 'pc',
  entry_type text check (entry_type in ('in', 'out')),
  quantity_before integer check (quantity_before is null or quantity_before >= 0),
  quantity_after integer check (quantity_after is null or quantity_after >= 0),
  activity_date date not null,
  details text,
  created_at timestamptz not null default now()
);

create index if not exists activity_logs_created_at_idx
  on public.activity_logs (created_at desc);

alter table public.user_profiles enable row level security;
alter table public.app_state enable row level security;
alter table public.activity_logs enable row level security;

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

create or replace function public.stamp_inventory_activity_actor()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  select username, full_name, role
    into new.actor_username, new.actor_name, new.actor_role
    from public.user_profiles
    where id = auth.uid();

  if not found then
    raise exception 'An inventory account is required to record activity.';
  end if;

  new.actor_id := auth.uid();
  return new;
end;
$$;

revoke all on function public.stamp_inventory_activity_actor() from public;

drop trigger if exists activity_logs_stamp_actor on public.activity_logs;
create trigger activity_logs_stamp_actor
  before insert on public.activity_logs
  for each row execute function public.stamp_inventory_activity_actor();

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

drop policy if exists "Admins can read activity logs" on public.activity_logs;
create policy "Admins can read activity logs"
  on public.activity_logs
  for select
  to authenticated
  using (public.is_inventory_admin());

drop policy if exists "Authenticated users can record their activity" on public.activity_logs;
create policy "Authenticated users can record their activity"
  on public.activity_logs
  for insert
  to authenticated
  with check (actor_id = auth.uid());

grant select on public.user_profiles to authenticated;
grant select, insert, update, delete on public.app_state to authenticated;
revoke all on public.activity_logs from anon, authenticated, public;
grant select, insert on public.activity_logs to authenticated;
