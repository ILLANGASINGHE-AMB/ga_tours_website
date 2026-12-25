# Supabase SQL Migrations

Base schema: `../schema.sql` (run once on a fresh project).

New incremental SQL changes are kept here as separate, idempotent migration files (run in order in **Supabase Dashboard → SQL Editor**):

1. `20261224_01_tourism_cards.sql` — creates & seeds `public.tourism_cards` ("Your Journey, Your Way" cards on `/tourism`).
2. `20261224_02_explore_section.sql` — creates & seeds `public.explore_section` (homepage "Explore Sri Lanka" heading & View All button).
3. `20261224_03_about_section.sql` — creates & seeds `public.about_section` (`/about` copy, stats & up to 5 interactive stacked photos).
4. `20261224_04_hero_stats.sql` — updates the homepage hero status bar stats (`5+`, `4.9/5`, `500+`, `10+`).
5. `20261224_05_contact_details.sql` — updates live WhatsApp, phone, Facebook, Gmail, and address in `public.site_data` and `public.services`.
6. `20261224_06_feedbacks.sql` — creates & seeds `public.feedbacks` (`name`, `email`, `feedback`, `rating`, moderation status, RLS locked to `service_role`).
7. `20261224_07_security_hardening.sql` — revokes `PUBLIC`/`anon`/`authenticated` grants across all tables, forces RLS with explicit deny-all policies, locks `set_updated_at()` `search_path`, adds strict `CHECK` constraints, protects the `media` storage bucket from anonymous writes/deletes, and creates dedicated `rate_limits` and `security_audit_logs` tables.
8. `20261224_08_editable_services.sql` — adds `public.services.sections` (`jsonb`) for editable info cards/sections inside each service and relaxes the hardcoded 3-service `CHECK` constraint on `public.vehicles.service` and `public.feedbacks.service` so custom services can have their own vehicles and records.
9. `20261224_09_destination_gallery.sql` — adds `public.destinations.gallery_images` (`jsonb` array) and backfills existing destination photos so Explore Sri Lanka destinations support multiple uploaded/editable gallery photos.
10. `20261224_10_tourism_page.sql` — creates & seeds `public.tourism_page` (every heading, button, notice and inquiry-form label on `/tourism`), adds `public.vehicles.hero_headline`, and creates & seeds `public.faqs` (editable FAQs for `/tourism`, `/rent-a-car`, `/wedding-and-events`). Locked to `service_role` like migration 07. Edit all of it in Admin → Tourism Page.
11. `20261224_11_rent_a_car_page.sql` — creates & seeds `public.rent_a_car_page` (every heading, button, calculator text, reservation-form label, WhatsApp message line, requirement answer and vehicle-page wording of `/rent-a-car`). FAQs reuse `public.faqs` from migration 10. Locked to `service_role` like migration 07. Edit all of it in Admin → Rent a Car Page.
12. `20261224_12_events_page.sql` — creates & seeds `public.events_page` (every heading, button, notice, quotation-form label, duration choice, WhatsApp message line and vehicle-page wording of `/wedding-and-events`). FAQs reuse `public.faqs` and the hero title reuses `public.vehicles.hero_headline` (migration 10). Locked to `service_role` like migration 07. Edit all of it in Admin → Wedding & Events Page.
13. `20261224_13_rental_id_uploads.sql` — creates the private `rental-ids` Supabase Storage bucket (`public = false`, PNG/JPEG only, 5 MB limit) and restrictive `storage.objects` policies so NIC verification photos uploaded through the Rent a Car form are only accessible via expiring signed links included in the WhatsApp message.
14. `20261224_14_customer_records.sql` — creates `public.customer_records` (storing customer bookings, selected service, selected vehicle, private NIC storage paths, and expiration timestamps) and `public.rental_settings` (admin-configurable NIC expiration hours and auto-delete toggle), strictly locked to `service_role` with forced RLS.
15. `20261225_15_local_foreign_pricing.sql` — adds `public.vehicles.starting_price_foreign` (so each vehicle supports separate **Local** and **Foreign** rates while keeping `starting_price` as the Local rate) and `public.customer_records.customer_type` (`'local'` | `'foreign'`) for Rent a Car submissions.
