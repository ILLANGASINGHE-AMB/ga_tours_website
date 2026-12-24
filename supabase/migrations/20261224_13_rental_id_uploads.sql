-- =============================================================================
-- Migration 13: Private Storage Bucket for Rent-a-Car NIC Verification Photos
--   storage.buckets ('rental-ids')   PRIVATE bucket (public = false) for customer
--                                    NIC front & back uploads (PNG / JPEG, max 5 MB).
--
-- Security model:
--   - Anonymous & authenticated roles are explicitly DENIED all access to
--     storage.objects in the 'rental-ids' bucket.
--   - Uploads happen strictly server-side via Next.js POST /api/rental-documents
--     using the service_role key after magic-byte PNG/JPEG validation & rate limiting.
--   - Access is granted solely through server-minted, time-limited signed URLs
--     (7-day expiry) embedded in the customer's WhatsApp reservation message.
--
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Paste -> Run.
-- Safe to re-run (fully idempotent).
-- =============================================================================

-- 1. Create private bucket for NIC verification photos (PNG & JPEG only, 5 MB max)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('rental-ids', 'rental-ids', false, 5242880, array['image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2. Lock down storage.objects for the private 'rental-ids' bucket:
--    No direct anon or authenticated reads, writes, updates, or deletes.
do $$
begin
  if to_regclass('storage.objects') is not null then
    drop policy if exists "rental_ids_deny_anon_auth_select" on storage.objects;
    create policy "rental_ids_deny_anon_auth_select"
      on storage.objects
      as restrictive
      for select
      to anon, authenticated
      using (bucket_id <> 'rental-ids');

    drop policy if exists "rental_ids_deny_anon_auth_insert" on storage.objects;
    create policy "rental_ids_deny_anon_auth_insert"
      on storage.objects
      as restrictive
      for insert
      to anon, authenticated
      with check (bucket_id <> 'rental-ids');

    drop policy if exists "rental_ids_deny_anon_auth_update" on storage.objects;
    create policy "rental_ids_deny_anon_auth_update"
      on storage.objects
      as restrictive
      for update
      to anon, authenticated
      using (bucket_id <> 'rental-ids')
      with check (bucket_id <> 'rental-ids');

    drop policy if exists "rental_ids_deny_anon_auth_delete" on storage.objects;
    create policy "rental_ids_deny_anon_auth_delete"
      on storage.objects
      as restrictive
      for delete
      to anon, authenticated
      using (bucket_id <> 'rental-ids');
  end if;
end
$$;
