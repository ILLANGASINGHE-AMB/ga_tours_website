-- =============================================================================
-- Migration 09: Multi-Photo Gallery Support for Explore Sri Lanka / Destinations
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Paste -> Run.
-- Safe to re-run (fully idempotent; never overwrites edited Admin Panel data).
-- =============================================================================

-- 1. Add `gallery_images` JSONB array column to `public.destinations`
alter table public.destinations
  add column if not exists gallery_images jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'chk_destinations_gallery_array') then
    alter table public.destinations
      add constraint chk_destinations_gallery_array check (jsonb_typeof(gallery_images) = 'array');
  end if;
end
$$;

-- 2. Backfill `gallery_images` from existing `image_url` and `hero_image_url` where empty
update public.destinations
set gallery_images = (
  select coalesce(jsonb_agg(u), '[]'::jsonb)
  from (
    select distinct u
    from unnest(array[nullif(image_url, ''), nullif(hero_image_url, '')]) as u
    where u is not null
  ) s
)
where gallery_images is null or gallery_images = '[]'::jsonb;
