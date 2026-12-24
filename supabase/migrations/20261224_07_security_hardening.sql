-- =============================================================================
-- Migration 07: Database Security Hardening (RLS, Privileges, Search Path,
-- Constraints, Storage Protection, Rate Limits & Security Audit Logs)
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Paste -> Run.
-- Safe to re-run (fully idempotent).
-- =============================================================================

-- 1. Harden shared updated_at trigger function with locked search_path
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;
grant execute on function public.set_updated_at() to service_role;

-- 2. Dedicated server-side rate_limits table (keeps site_data clean & supports TTL cleanup)
create table if not exists public.rate_limits (
  key          text primary key check (char_length(key) between 1 and 120),
  count        integer not null default 0 check (count >= 0),
  window_start timestamptz not null default now(),
  locked_until timestamptz,
  expires_at   timestamptz not null default (now() + interval '1 hour'),
  updated_at   timestamptz not null default now()
);

create index if not exists idx_rate_limits_expires_at on public.rate_limits (expires_at);

drop trigger if exists trg_rate_limits_updated_at on public.rate_limits;
create trigger trg_rate_limits_updated_at
  before update on public.rate_limits
  for each row execute function public.set_updated_at();

-- 3. Dedicated server-side security audit log table (auth events, lockouts, password changes)
create table if not exists public.security_audit_logs (
  id         bigserial primary key,
  event_type text not null check (char_length(event_type) between 1 and 64),
  actor      text not null default 'anonymous' check (char_length(actor) <= 160),
  ip_hash    text not null default '' check (char_length(ip_hash) <= 64),
  detail     text not null default '' check (char_length(detail) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists idx_security_audit_logs_created on public.security_audit_logs (created_at desc);
create index if not exists idx_security_audit_logs_event on public.security_audit_logs (event_type, created_at desc);

-- 4. Lock down ALL public tables:
--    - Revoke all grants from PUBLIC, anon, and authenticated
--    - Enable + FORCE Row Level Security
--    - Create explicit deny-all policies for anon & authenticated
--    - Grant full CRUD exclusively to service_role (server-side only)
do $$
declare
  tbl text;
  all_tables text[] := array[
    'site_data',
    'gallery_items',
    'vehicles',
    'services',
    'destinations',
    'tourism_cards',
    'explore_section',
    'about_section',
    'feedbacks',
    'rate_limits',
    'security_audit_logs'
  ];
begin
  foreach tbl in array all_tables loop
    if to_regclass('public.' || tbl) is not null then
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
    end if;
  end loop;
end
$$;

-- Allow service_role to advance bigserial sequence on security_audit_logs
grant usage, select on sequence public.security_audit_logs_id_seq to service_role;
revoke all on sequence public.security_audit_logs_id_seq from public, anon, authenticated;

-- 5. Strengthen data-integrity & anti-abuse CHECK constraints (idempotent)
do $$
begin
  -- site_data key & payload size limits (max 2 MB JSON document per key)
  if not exists (select 1 from pg_constraint where conname = 'chk_site_data_key_len') then
    alter table public.site_data
      add constraint chk_site_data_key_len check (char_length(key) between 1 and 120);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'chk_site_data_val_size') then
    alter table public.site_data
      add constraint chk_site_data_val_size check (pg_column_size(value) <= 2097152);
  end if;

  -- feedbacks strict field bounds (protects against oversized spam payloads)
  if to_regclass('public.feedbacks') is not null then
    if not exists (select 1 from pg_constraint where conname = 'chk_feedbacks_name_len') then
      alter table public.feedbacks
        add constraint chk_feedbacks_name_len check (char_length(trim(name)) between 1 and 100);
    end if;
    if not exists (select 1 from pg_constraint where conname = 'chk_feedbacks_email_len') then
      alter table public.feedbacks
        add constraint chk_feedbacks_email_len check (char_length(email) <= 160);
    end if;
    if not exists (select 1 from pg_constraint where conname = 'chk_feedbacks_location_len') then
      alter table public.feedbacks
        add constraint chk_feedbacks_location_len check (char_length(location) <= 100);
    end if;
    if not exists (select 1 from pg_constraint where conname = 'chk_feedbacks_body_len') then
      alter table public.feedbacks
        add constraint chk_feedbacks_body_len check (char_length(trim(feedback)) between 1 and 2000);
    end if;
  end if;

  -- Slug format checks on catalog tables
  if not exists (select 1 from pg_constraint where conname = 'chk_vehicles_slug_fmt') then
    alter table public.vehicles
      add constraint chk_vehicles_slug_fmt check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'chk_services_slug_fmt') then
    alter table public.services
      add constraint chk_services_slug_fmt check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'chk_destinations_slug_fmt') then
    alter table public.destinations
      add constraint chk_destinations_slug_fmt check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80);
  end if;
end
$$;

-- 6. Lock down Supabase Storage "media" bucket policies:
--    Public read-only for images in media bucket; NO anonymous/authenticated uploads or deletes.
do $$
begin
  if to_regclass('storage.objects') is not null then
    drop policy if exists "media_public_read" on storage.objects;
    create policy "media_public_read"
      on storage.objects
      for select
      to anon, authenticated
      using (bucket_id = 'media');

    drop policy if exists "media_deny_anon_write" on storage.objects;
    create policy "media_deny_anon_write"
      on storage.objects
      as restrictive
      for insert
      to anon, authenticated
      with check (bucket_id <> 'media');

    drop policy if exists "media_deny_anon_update" on storage.objects;
    create policy "media_deny_anon_update"
      on storage.objects
      as restrictive
      for update
      to anon, authenticated
      using (bucket_id <> 'media')
      with check (bucket_id <> 'media');

    drop policy if exists "media_deny_anon_delete" on storage.objects;
    create policy "media_deny_anon_delete"
      on storage.objects
      as restrictive
      for delete
      to anon, authenticated
      using (bucket_id <> 'media');
  end if;
end
$$;
