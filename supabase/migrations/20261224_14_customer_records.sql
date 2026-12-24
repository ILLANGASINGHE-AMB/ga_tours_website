-- =============================================================================
-- Migration 14: Customer Details (NIC Verification Records) & Configurable NIC Expiry
--   public.customer_records   stores customer submissions (service, vehicle, name,
--                             contact info, private NIC storage paths, expiration).
--   public.rental_settings    single-row table storing admin-configurable NIC
--                             expiration duration (hours) and auto-delete setting.
--
-- Security model:
--   - Strict RLS enabled & FORCED on both tables.
--   - All grants revoked from PUBLIC, anon, and authenticated; explicit deny-all
--     restrictive policies for anon & authenticated.
--   - Server-side service_role access only (Admin Panel & Next.js API routes).
--
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Paste -> Run.
-- Safe to re-run (fully idempotent).
-- Requires: supabase/schema.sql and migration 13 (rental-ids bucket) applied.
-- =============================================================================

-- 1. Customer verification & booking records
create table if not exists public.customer_records (
  id              text primary key check (char_length(id) between 1 and 80),
  reference       text not null default '' check (char_length(reference) <= 60),
  service         text not null default 'rent-a-car'
                    check (service ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(service) <= 80),
  vehicle_id      text not null default '' check (char_length(vehicle_id) <= 80),
  vehicle_name    text not null default '' check (char_length(vehicle_name) <= 120),
  customer_name   text not null check (char_length(trim(customer_name)) between 1 and 120),
  nic_number      text not null default '' check (char_length(nic_number) <= 60),
  phone           text not null default '' check (char_length(phone) <= 50),
  address         text not null default '' check (char_length(address) <= 300),
  email           text not null default '' check (char_length(email) <= 160),
  pickup_date     text not null default '' check (char_length(pickup_date) <= 40),
  return_date     text not null default '' check (char_length(return_date) <= 40),
  pickup_time     text not null default '' check (char_length(pickup_time) <= 20),
  pickup_location text not null default '' check (char_length(pickup_location) <= 200),
  special_notes   text not null default '' check (char_length(special_notes) <= 1500),
  estimated_total text not null default '' check (char_length(estimated_total) <= 60),
  nic_front_path  text not null default '' check (char_length(nic_front_path) <= 240),
  nic_back_path   text not null default '' check (char_length(nic_back_path) <= 240),
  nic_expires_at  timestamptz not null default (now() + interval '7 days'),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists idx_customer_records_created
  on public.customer_records (created_at desc);

create index if not exists idx_customer_records_expires
  on public.customer_records (nic_expires_at);

drop trigger if exists trg_customer_records_updated_at on public.customer_records;
create trigger trg_customer_records_updated_at
  before update on public.customer_records
  for each row execute function public.set_updated_at();

-- 2. Admin-configurable NIC expiration settings (single row: id = 'default')
create table if not exists public.rental_settings (
  id                  text primary key default 'default' check (id = 'default'),
  nic_expiry_hours    integer not null default 168 check (nic_expiry_hours between 1 and 8760),
  auto_delete_expired boolean not null default false,
  updated_at          timestamptz not null default now()
);

drop trigger if exists trg_rental_settings_updated_at on public.rental_settings;
create trigger trg_rental_settings_updated_at
  before update on public.rental_settings
  for each row execute function public.set_updated_at();

insert into public.rental_settings (id, nic_expiry_hours, auto_delete_expired)
values ('default', 168, false)
on conflict (id) do nothing;

-- 3. Lock down both tables strictly to service_role (matching migration 07)
do $$
declare
  tbl text;
  target_tables text[] := array['customer_records', 'rental_settings'];
begin
  foreach tbl in array target_tables loop
    execute format('revoke all on table public.%I from public, anon, authenticated', tbl);
    execute format('grant select, insert, update, delete on table public.%I to service_role', tbl);
    execute format('alter table public.%I enable row level security', tbl);
    execute format('alter table public.%I force row level security', tbl);

    execute format('drop policy if exists "deny_anon_all" on public.%I', tbl);
    execute format(
      'create policy "deny_anon_all" on public.%I as restrictive for all to anon using (false) with check (false)',
      tbl
    );

    execute format('drop policy if exists "deny_authenticated_all" on public.%I', tbl);
    execute format(
      'create policy "deny_authenticated_all" on public.%I as restrictive for all to authenticated using (false) with check (false)',
      tbl
    );
  end loop;
end
$$;
