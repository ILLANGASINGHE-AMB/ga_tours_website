-- =============================================================================
-- Migration 15: Separate Local & Foreign pricing for vehicles and customer type
--   1. public.vehicles.starting_price_foreign   stores the Foreign tourist rate
--      while public.vehicles.starting_price continues to store the Local rate.
--   2. public.customer_records.customer_type    records whether a Rent a Car
--      submission was booked as 'local' or 'foreign'.
--
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Paste -> Run.
-- Safe to re-run (fully idempotent).
-- =============================================================================

-- 1. Add Foreign price column to public.vehicles
alter table public.vehicles
  add column if not exists starting_price_foreign text not null default '';

-- 2. Add Local / Foreign customer_type column to public.customer_records
alter table public.customer_records
  add column if not exists customer_type text not null default 'local';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'customer_records_customer_type_check'
      and conrelid = 'public.customer_records'::regclass
  ) then
    alter table public.customer_records
      add constraint customer_records_customer_type_check
      check (customer_type in ('local', 'foreign'));
  end if;
end
$$;
