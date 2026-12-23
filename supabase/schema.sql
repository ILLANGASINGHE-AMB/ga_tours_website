-- GA Tours: run this once in the Supabase dashboard (SQL Editor -> New query -> paste -> Run).

-- 1. One table holds the whole website (content, fleet, gallery, settings, admin accounts) as JSON.
create table if not exists public.site_data (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

-- 2. Lock it down. With row-level security on and NO policies, the public (anon) key can read nothing.
--    Only the website's server, using the secret service-role key, can read and write.
alter table public.site_data enable row level security;

-- 2b. Give the website's server key access to the table (needed when "Grant API access to new tables
--     automatically" is switched off). The public keys (anon, authenticated) get nothing.
grant select, insert, update, delete on public.site_data to service_role;

-- 3. A public bucket for uploaded photos. Anyone can view a photo by its address;
--    only the server can upload or delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
