# Supabase SQL Migrations

Base schema: `../schema.sql` (run once on a fresh project).

New incremental SQL changes are kept here as separate, idempotent migration files (run in order in **Supabase Dashboard → SQL Editor**):

1. `20261224_01_tourism_cards.sql` — creates & seeds `public.tourism_cards` ("Your Journey, Your Way" cards on `/tourism`).
2. `20261224_02_explore_section.sql` — creates & seeds `public.explore_section` (homepage "Explore Sri Lanka" heading & View All button).
3. `20261224_03_about_section.sql` — creates & seeds `public.about_section` (`/about` copy, stats & up to 5 interactive stacked photos).
