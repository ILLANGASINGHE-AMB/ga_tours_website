-- =============================================================================
-- GA Tours & Rent a Car — Complete Supabase Schema & Initial Seed Data
-- Run this in Supabase Dashboard -> SQL Editor -> New query -> Paste -> Run.
-- Safe to re-run: uses IF NOT EXISTS and ON CONFLICT DO NOTHING so your
-- edited Admin Panel data is never overwritten.
-- =============================================================================

-- 1. Key-value store for site-wide settings, CMS copy, appearance, SEO, admin auth
create table if not exists public.site_data (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.site_data enable row level security;
alter table public.site_data force row level security;
revoke all on table public.site_data from public, anon, authenticated;
grant select, insert, update, delete on public.site_data to service_role;

-- 2. Public Storage bucket for uploaded photos (uploads/deletes strictly via server service_role)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 3. Shared updated_at trigger helper (SECURITY INVOKER + fixed search_path — Supabase best practice)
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

-- =============================================================================
-- 4. GALLERY ITEMS (replaces hardcoded gallery photos & details)
-- =============================================================================
create table if not exists public.gallery_items (
  id         text primary key,
  title      text not null,
  caption    text not null default '',
  category   text not null check (category in ('Vehicles', 'Tourism', 'Weddings', 'Events', 'Company')),
  image_url  text not null,
  alt_text   text not null default '',
  featured   boolean not null default false,
  visible    boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_gallery_items_order on public.gallery_items (sort_order, created_at desc);
create index if not exists idx_gallery_items_cat_vis on public.gallery_items (category, visible);

alter table public.gallery_items enable row level security;
grant select, insert, update, delete on public.gallery_items to service_role;

drop trigger if exists trg_gallery_items_updated_at on public.gallery_items;
create trigger trg_gallery_items_updated_at
  before update on public.gallery_items
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 5. VEHICLES (Our Fleet + Rent a Car / Tourism / Weddings showcases)
-- =============================================================================
create table if not exists public.vehicles (
  id                text primary key,
  slug              text not null unique,
  name              text not null,
  short_name        text not null default '',
  service           text not null check (service ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(service) <= 80),
  category_label    text not null default '',
  manufacturer      text not null default '',
  backdrop_word     text not null default '',
  tagline           text not null default '',
  description       text not null default '',
  starting_price         text not null default '',
  starting_price_foreign text not null default '',
  price_unit             text not null default '',
  availability_note text not null default 'Available for inquiry',
  featured          boolean not null default false,
  active            boolean not null default true,
  archived          boolean not null default false,
  image_url         text not null,
  cutout_image_url  text not null default '',
  gallery_images    jsonb not null default '[]'::jsonb,
  features          jsonb not null default '[]'::jsonb,
  specs             jsonb not null default '{}'::jsonb,
  sort_order        integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists idx_vehicles_order on public.vehicles (sort_order, name);
create index if not exists idx_vehicles_service_live on public.vehicles (service, active, archived);

alter table public.vehicles enable row level security;
grant select, insert, update, delete on public.vehicles to service_role;

drop trigger if exists trg_vehicles_updated_at on public.vehicles;
create trigger trg_vehicles_updated_at
  before update on public.vehicles
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 6. SERVICES (Rent a Car, Tourism, Weddings & Events, plus custom services)
-- =============================================================================
create table if not exists public.services (
  slug            text primary key,
  title           text not null,
  short_title     text not null default '',
  badge           text not null default '',
  summary         text not null default '',
  description     text not null default '',
  image_url       text not null default '',
  highlights      jsonb not null default '[]'::jsonb,
  use_cases       jsonb not null default '[]'::jsonb,
  requirements    jsonb not null default '[]'::jsonb,
  sections        jsonb not null default '[]'::jsonb check (jsonb_typeof(sections) = 'array'),
  whatsapp_number text not null default '',
  cta_label       text not null default 'Explore Service',
  href            text not null,
  sort_order      integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists idx_services_order on public.services (sort_order, slug);

alter table public.services enable row level security;
grant select, insert, update, delete on public.services to service_role;

drop trigger if exists trg_services_updated_at on public.services;
create trigger trg_services_updated_at
  before update on public.services
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 7. DESTINATIONS (Explore Sri Lanka + Destinations listing & detail pages)
-- =============================================================================
create table if not exists public.destinations (
  slug           text primary key,
  name           text not null,
  area           text not null default '',
  description    text not null default '',
  image_url      text not null default '',
  hero_image_url text not null default '',
  gallery_images jsonb not null default '[]'::jsonb check (jsonb_typeof(gallery_images) = 'array'),
  highlights     jsonb not null default '[]'::jsonb,
  nearby         jsonb not null default '[]'::jsonb,
  sort_order     integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists idx_destinations_order on public.destinations (sort_order, name);

alter table public.destinations enable row level security;
grant select, insert, update, delete on public.destinations to service_role;

drop trigger if exists trg_destinations_updated_at on public.destinations;
create trigger trg_destinations_updated_at
  before update on public.destinations
  for each row execute function public.set_updated_at();

-- =============================================================================
-- INITIAL SEED DATA (idempotent — ON CONFLICT DO NOTHING)
-- =============================================================================

-- Seed: gallery_items
insert into public.gallery_items (id, title, caption, category, image_url, alt_text, featured, visible, sort_order) values ('gal-1', 'Mercedes-Benz Bridal Arrival', 'Executive obsidian-black sedan prepared for wedding ceremonies and VIP arrivals.', 'Weddings', '/images/mercedes-benz-sedan.jpg', 'Black Mercedes-Benz luxury sedan with ivory wedding ribbon in front of colonial villa', true, true, 1) on conflict (id) do nothing;
insert into public.gallery_items (id, title, caption, category, image_url, alt_text, featured, visible, sort_order) values ('gal-2', 'Toyota Prado Resort Arrival', 'Prestigious pearl-white Prado SUV ready for events and executive travel.', 'Events', '/images/toyota-prado.jpg', 'Pearl-white Toyota Land Cruiser Prado luxury SUV parked at a tropical boutique resort', true, true, 2) on conflict (id) do nothing;
insert into public.gallery_items (id, title, caption, category, image_url, alt_text, featured, visible, sort_order) values ('gal-3', 'Sri Lanka Highland Routes', 'Scenic winding roads through misty emerald tea estates for private day tours.', 'Tourism', '/images/tourism-highlands.jpg', 'Misty emerald tea plantations and winding mountain road in Sri Lankan highlands at sunrise', true, true, 3) on conflict (id) do nothing;
insert into public.gallery_items (id, title, caption, category, image_url, alt_text, featured, visible, sort_order) values ('gal-4', 'Toyota Aqua Coastal Drive', 'Quiet hybrid comfort along palm-lined southern coastal roads.', 'Tourism', '/images/toyota-aqua.jpg', 'Silver-pearl Toyota Aqua hybrid hatchback parked along palm-lined coastal road in Sri Lanka', true, true, 4) on conflict (id) do nothing;
insert into public.gallery_items (id, title, caption, category, image_url, alt_text, featured, visible, sort_order) values ('gal-5', 'Toyota HiAce Tour Van', 'Spacious family and group touring vehicle ready for airport transfers and island trips.', 'Vehicles', '/images/toyota-hiace.jpg', 'White Toyota HiAce passenger tour van on a scenic tea plantation road', true, true, 5) on conflict (id) do nothing;
insert into public.gallery_items (id, title, caption, category, image_url, alt_text, featured, visible, sort_order) values ('gal-6', 'Suzuki Wagon R 01', 'Clean, fuel-efficient Pearl White hatchback ideal for self-drive rentals.', 'Vehicles', '/images/suzuki-wagon-r-01.jpg', 'Pearl-white Suzuki Wagon R compact hatchback parked on modern sunlit driveway', true, true, 6) on conflict (id) do nothing;

-- Seed: vehicles
insert into public.vehicles (id, slug, name, short_name, service, category_label, manufacturer, backdrop_word, tagline, description, starting_price, price_unit, availability_note, featured, active, archived, image_url, cutout_image_url, gallery_images, features, specs, sort_order) values ('veh-wagon-r-01', 'suzuki-wagon-r-01', 'Suzuki Wagon R 01', 'Wagon R 01', 'rent-a-car', 'Compact Hatchback', 'SUZUKI', 'WAGON R', 'Pearl White · Economical city & daily self-drive companion.', 'Our Pearl White Suzuki Wagon R 01 offers excellent fuel efficiency, easy urban parking, and a surprisingly spacious cabin with cold air conditioning. Ideal for daily errands, business trips, and flexible multi-day rentals.', 'LKR 7,500', 'per day (indicative)', 'Available for self-drive inquiry', true, true, false, '/images/suzuki-wagon-r-01.jpg', '/images/vehicles/suzuki-wagon-r-01.png', '["/images/suzuki-wagon-r-01.jpg"]'::jsonb, '["Cold air conditioning", "Fuel-efficient compact hybrid", "Bluetooth audio & USB charging", "Easy city maneuvering & parking"]'::jsonb, '{"capacity": "4 Passengers", "transmission": "Automatic", "fuelType": "Hybrid", "luggage": "2 Small Bags", "ac": "Dual-zone Front AC", "driverOption": "Self-Drive", "year": "2018", "color": "Pearl White"}'::jsonb, 1) on conflict (id) do nothing;
insert into public.vehicles (id, slug, name, short_name, service, category_label, manufacturer, backdrop_word, tagline, description, starting_price, price_unit, availability_note, featured, active, archived, image_url, cutout_image_url, gallery_images, features, specs, sort_order) values ('veh-wagon-r-02', 'suzuki-wagon-r-02', 'Suzuki Wagon R 02', 'Wagon R 02', 'rent-a-car', 'Compact Hatchback', 'SUZUKI', 'WAGON R', 'Silver Metallic · Clean, reliable rental for effortless mobility.', 'Our Silver Metallic Suzuki Wagon R 02 delivers the same economical comfort and agile handling as Wagon R 01—ready for short city bookings, weekend coastal escapes, or extended monthly rentals.', 'LKR 7,500', 'per day (indicative)', 'Available for self-drive inquiry', false, true, false, '/images/suzuki-wagon-r-02.jpg', '/images/vehicles/suzuki-wagon-r-02.png', '["/images/suzuki-wagon-r-02.jpg"]'::jsonb, '["Low fuel consumption", "Spacious folding rear seats", "Reverse camera & parking ease", "Spotless sanitized interior"]'::jsonb, '{"capacity": "4 Passengers", "transmission": "Automatic", "fuelType": "Hybrid", "luggage": "2 Small Bags", "ac": "Climate Control AC", "driverOption": "Self-Drive", "year": "2018", "color": "Silver Metallic"}'::jsonb, 2) on conflict (id) do nothing;
insert into public.vehicles (id, slug, name, short_name, service, category_label, manufacturer, backdrop_word, tagline, description, starting_price, price_unit, availability_note, featured, active, archived, image_url, cutout_image_url, gallery_images, features, specs, sort_order) values ('veh-toyota-hiace', 'toyota-hiace', 'Toyota HiAce', 'Toyota HiAce', 'tourism', 'Tourism Passenger Van', 'TOYOTA', 'HIACE', 'Spacious executive van for families, groups, and island tours.', 'Built for relaxed long-distance travel across Sri Lanka, our Toyota HiAce provides generous legroom, full dual air conditioning, and ample luggage space for airport transfers, family trips, and multi-day private tours.', 'Custom Quote', 'by route & duration', 'Available with experienced driver', true, true, false, '/images/toyota-hiace.jpg', '/images/vehicles/toyota-hiace.png', '["/images/toyota-hiace.jpg", "/images/tourism-highlands.jpg"]'::jsonb, '["Reclining high-back passenger seats", "Full rear & front air conditioning", "Generous luggage capacity", "Ideal for CMB airport & hill country trips"]'::jsonb, '{"capacity": "9–10 Passengers", "transmission": "Automatic", "fuelType": "Diesel", "luggage": "6–8 Large Suitcases", "ac": "Dual-Line Cabin AC", "driverOption": "Chauffeur Driven", "year": "2019", "color": "Pure White"}'::jsonb, 3) on conflict (id) do nothing;
insert into public.vehicles (id, slug, name, short_name, service, category_label, manufacturer, backdrop_word, tagline, description, starting_price, price_unit, availability_note, featured, active, archived, image_url, cutout_image_url, gallery_images, features, specs, sort_order) values ('veh-toyota-aqua', 'toyota-aqua', 'Toyota Aqua', 'Toyota Aqua', 'tourism', 'Hybrid Tour Hatchback', 'TOYOTA', 'AQUA', 'Quiet, efficient hybrid ideal for couples and airport transfers.', 'Our Toyota Aqua hybrid is a favorite for solo travelers, couples, and small families looking for smooth highway comfort and quiet cabin travel between Colombo, the airport, Galle, and Kandy.', 'Custom Quote', 'by route & distance', 'Available for transfers & day tours', true, true, false, '/images/toyota-aqua.jpg', '/images/vehicles/toyota-aqua.png', '["/images/toyota-aqua.jpg"]'::jsonb, '["Smooth whisper-quiet hybrid drive", "Comfortable for 2–3 travelers with luggage", "Ideal for point-to-point hotel transfers", "Air-conditioned executive cabin"]'::jsonb, '{"capacity": "3–4 Passengers", "transmission": "CVT Hybrid", "fuelType": "Hybrid", "luggage": "2–3 Bags", "ac": "Automatic Climate AC", "driverOption": "Chauffeur Driven", "year": "2017", "color": "Silver Pearl"}'::jsonb, 4) on conflict (id) do nothing;
insert into public.vehicles (id, slug, name, short_name, service, category_label, manufacturer, backdrop_word, tagline, description, starting_price, price_unit, availability_note, featured, active, archived, image_url, cutout_image_url, gallery_images, features, specs, sort_order) values ('veh-mercedes-benz', 'mercedes-benz-sedan', 'Mercedes-Benz Sedan', 'Mercedes-Benz', 'wedding-and-events', 'Luxury Executive Sedan', 'MERCEDES-BENZ', 'MERCEDES', 'Timeless prestige for weddings, bridal arrivals, and VIP travel.', 'Make an unforgettable entrance in our impeccably maintained obsidian-black Mercedes-Benz sedan. Perfect for wedding day ceremonies, executive VIP transfers, anniversary dinners, and editorial bridal photography.', 'Quotation Only', 'tailored event package', 'Available for events & VIP hire', true, true, false, '/images/mercedes-benz-sedan.jpg', '/images/vehicles/mercedes-benz-sedan.png', '["/images/mercedes-benz-sedan.jpg"]'::jsonb, '["Chauffeur in formal attire", "Optional bridal ribbon coordination", "Plush leather interior & ambient cabin", "Punctual ceremony & venue timing"]'::jsonb, '{"capacity": "3–4 Passengers", "transmission": "Automatic", "fuelType": "Petrol", "luggage": "2 Suitcases", "ac": "Dual-Zone Luxury AC", "driverOption": "Chauffeur Driven", "year": "2018", "color": "Obsidian Black"}'::jsonb, 5) on conflict (id) do nothing;
insert into public.vehicles (id, slug, name, short_name, service, category_label, manufacturer, backdrop_word, tagline, description, starting_price, price_unit, availability_note, featured, active, archived, image_url, cutout_image_url, gallery_images, features, specs, sort_order) values ('veh-toyota-prado', 'toyota-prado', 'Toyota Prado', 'Toyota Prado', 'wedding-and-events', 'Prestige Luxury SUV', 'TOYOTA', 'PRADO', 'Commanding presence for weddings, corporate delegations & VIPs.', 'Combining refined luxury with commanding road presence, our pearl-white Toyota Land Cruiser Prado is suited for wedding convoys, bridal photography, corporate executive transport, and grand special occasions.', 'Quotation Only', 'tailored event package', 'Available for events & VIP hire', true, true, false, '/images/toyota-prado.jpg', '/images/vehicles/toyota-prado.png', '["/images/toyota-prado.jpg"]'::jsonb, '["Elevated luxury SUV seating & legroom", "Executive black-tie chauffeur option", "Ideal for photography & resort arrivals", "Custom multi-stop event schedules"]'::jsonb, '{"capacity": "6 Passengers", "transmission": "Automatic", "fuelType": "Diesel", "luggage": "4 Suitcases", "ac": "Tri-Zone Climate AC", "driverOption": "Chauffeur Driven", "year": "2019", "color": "Pearl White"}'::jsonb, 6) on conflict (id) do nothing;

-- Seed: services
insert into public.services (slug, title, short_title, badge, summary, description, image_url, highlights, use_cases, requirements, whatsapp_number, cta_label, href, sort_order) values ('rent-a-car', 'Rent a Car', 'Rent a Car', 'Self-Drive Economy', 'Clean, fuel-efficient Suzuki Wagon R vehicles for city errands, daily commutes, and flexible island travel.', 'Enjoy effortless independence with our two meticulously maintained Suzuki Wagon R vehicles. Ideal for Colombo city drives, business trips, and weekend getaways with straightforward document verification and fast WhatsApp confirmation.', '/images/suzuki-wagon-r-01.jpg', '["Two inspected Suzuki Wagon R units available", "Automatic transmission & cold air conditioning", "Simple 5-step mobile booking & private ID upload", "Transparent rental terms & flexible pickup times"]'::jsonb, '["Daily City Commuting", "Business Visits", "Weekend Getaways", "Family Errands"]'::jsonb, '["Valid Sri Lankan Driving License (or valid International Driving Permit)", "National Identity Card (NIC) or Passport — front and back copies", "Contactable local phone number and residential address", "Refundable security deposit (details confirmed at quotation)"]'::jsonb, '+39 393 499 1100', 'Request a Rental', '/rent-a-car', 1) on conflict (slug) do nothing;
insert into public.services (slug, title, short_title, badge, summary, description, image_url, highlights, use_cases, requirements, whatsapp_number, cta_label, href, sort_order) values ('tourism', 'Tourism Transport', 'Tourism', 'Private Tours & Transfers', 'Comfortable Toyota HiAce van and Toyota Aqua hybrid for airport transfers, family trips, and scenic day tours.', 'Explore Sri Lanka at your own pace with reliable private transportation. Whether it is a punctual Bandaranaike International Airport transfer, a coastal day trip, or a multi-day highland tour, our Toyota HiAce and Toyota Aqua deliver smooth, air-conditioned comfort.', '/images/toyota-hiace.jpg', '["Toyota HiAce for families & groups up to 9–10 passengers", "Toyota Aqua Hybrid for couples & economical transfers", "Experienced, courteous drivers with route knowledge", "Flexible custom itineraries across Sri Lanka"]'::jsonb, '["Airport Transfers (CMB)", "Family Trips", "Hotel Transfers", "Day Tours & Excursions", "Long-Distance Journeys", "Private Tourist Transport"]'::jsonb, '[]'::jsonb, '+39 393 499 1100', 'Plan Your Trip', '/tourism', 2) on conflict (slug) do nothing;
insert into public.services (slug, title, short_title, badge, summary, description, image_url, highlights, use_cases, requirements, whatsapp_number, cta_label, href, sort_order) values ('wedding-and-events', 'Wedding & Events', 'Wedding & Events', 'Executive & Bridal', 'Arrive in timeless elegance with our Mercedes-Benz sedan and Toyota Prado for weddings, VIP travel, and special occasions.', 'Make milestone moments memorable with immaculately presented luxury vehicles. Because event durations, routes, and presentation requirements vary, we provide tailored quotation requests for bridal transport, corporate VIP arrivals, and photography shoots.', '/images/mercedes-benz-sedan.jpg', '["Executive Mercedes-Benz sedan & prestigious Toyota Prado SUV", "Spotless presentation with optional ribbon coordination", "Punctual uniformed chauffeur service", "Tailored quotations for custom event schedules"]'::jsonb, '["Wedding Car Hire", "Bridal Transport", "Photography Transport", "VIP Travel", "Corporate Events", "Anniversaries & Special Occasions"]'::jsonb, '[]'::jsonb, '+39 393 499 1100', 'Request a Quotation', '/wedding-and-events', 3) on conflict (slug) do nothing;

-- Seed: destinations
insert into public.destinations (slug, name, area, description, image_url, hero_image_url, highlights, nearby, sort_order) values ('sigiriya', 'Sigiriya', 'Matale', 'Climb through terraced gardens and the Lion’s Paw gateway to the ruins of a royal fortress atop a rock that rises above the central plains.', '/images/destinations/destinations/sigiriya.webp', '/images/destinations/hero/sigiriya.webp', '["Rock fortress", "Water gardens", "Summit views"]'::jsonb, '["Pidurangala Rock", "Dambulla Cave Temple"]'::jsonb, 1) on conflict (slug) do nothing;
insert into public.destinations (slug, name, area, description, image_url, hero_image_url, highlights, nearby, sort_order) values ('nine-arch-bridge', 'Nine Arch Bridge', 'Ella', 'This railway viaduct curves across a green valley near Ella. Follow a footpath to a hillside viewpoint to see its nine masonry arches framed by tea country.', '/images/destinations/destinations/nine-arch-bridge.webp', '/images/destinations/hero/nine-arch-bridge.webp', '["Railway viaduct", "Valley viewpoints", "Tea-country walks"]'::jsonb, '["Little Adam’s Peak", "Ella town"]'::jsonb, 2) on conflict (slug) do nothing;
insert into public.destinations (slug, name, area, description, image_url, hero_image_url, highlights, nearby, sort_order) values ('galle-fort', 'Galle Fort', 'Galle', 'Walk along sea-facing ramparts and through lanes lined with historic buildings, small museums and cafés. The lighthouse is a landmark at the southeastern edge of the fort.', '/images/destinations/destinations/galle-fort.webp', '/images/destinations/hero/galle-fort.webp', '["Seafront ramparts", "Galle Lighthouse", "Historic streets"]'::jsonb, '["Unawatuna Beach", "Japanese Peace Pagoda"]'::jsonb, 3) on conflict (slug) do nothing;
insert into public.destinations (slug, name, area, description, image_url, hero_image_url, highlights, nearby, sort_order) values ('nuwara-eliya', 'Nuwara Eliya', 'Central Province', 'Cool hill-country air, tea estates and lakeside walks make Nuwara Eliya a base for exploring Sri Lanka’s central highlands.', '/images/destinations/destinations/nuwara-eliya.webp', '/images/destinations/hero/nuwara-eliya.webp', '["Tea estates", "Gregory Lake", "Highland scenery"]'::jsonb, '["Hakgala Botanical Garden", "Lover’s Leap Waterfall"]'::jsonb, 4) on conflict (slug) do nothing;
insert into public.destinations (slug, name, area, description, image_url, hero_image_url, highlights, nearby, sort_order) values ('mirissa-beach', 'Mirissa Beach', 'Matara', 'Mirissa’s palm-lined bay is a south-coast stop for beach walks, ocean views and boat trips when conditions allow.', '/images/destinations/destinations/mirissa-beach.webp', '/images/destinations/hero/mirissa-beach.webp', '["Palm-lined bay", "Coastal sunsets", "Seasonal boat trips"]'::jsonb, '["Coconut Tree Hill", "Weligama Bay"]'::jsonb, 5) on conflict (slug) do nothing;
insert into public.destinations (slug, name, area, description, image_url, hero_image_url, highlights, nearby, sort_order) values ('kandy-temple', 'Temple of the Tooth', 'Kandy', 'Beside Kandy Lake, this active Buddhist temple houses a relic traditionally venerated as a tooth of the Buddha. Its shrine rooms and courtyards are part of Kandy’s historic royal precinct.', '/images/destinations/destinations/kandy-temple.webp', '/images/destinations/hero/kandy-temple.webp', '["Sacred shrine", "Temple architecture", "Kandy Lake"]'::jsonb, '["Royal Palace of Kandy", "Royal Botanic Gardens, Peradeniya"]'::jsonb, 6) on conflict (slug) do nothing;
insert into public.destinations (slug, name, area, description, image_url, hero_image_url, highlights, nearby, sort_order) values ('horton-plains', 'Horton Plains', 'Central Highlands', 'Walk through open montane grassland and cloud forest on the high plateau. The trail takes in the World’s End escarpment and Baker’s Falls.', '/images/destinations/destinations/horton-plains.webp', '/images/destinations/hero/horton-plains.webp', '["World’s End", "Baker’s Falls", "Cloud forest"]'::jsonb, '["Ohiya", "Pattipola"]'::jsonb, 7) on conflict (slug) do nothing;
insert into public.destinations (slug, name, area, description, image_url, hero_image_url, highlights, nearby, sort_order) values ('yala-national-park', 'Yala National Park', 'Southern Sri Lanka', 'Explore dry woodland, open grassland and lagoons on a guided safari. The park supports elephants, leopards and many bird species, with sightings varying by visit.', '/images/destinations/destinations/yala-national-park.webp', '/images/destinations/hero/yala-national-park.webp', '["Guided safaris", "Wildlife viewing", "Lagoons and scrubland"]'::jsonb, '["Kataragama", "Tissamaharama"]'::jsonb, 8) on conflict (slug) do nothing;

-- =============================================================================
-- 8. TOURISM CARDS ("Your Journey, Your Way" cards on /tourism)
-- =============================================================================
create table if not exists public.tourism_cards (
  id          text primary key,
  title       text not null,
  trip_type   text not null default '',
  description text not null default '',
  image_url   text not null default '',
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_tourism_cards_order on public.tourism_cards (sort_order, title);

alter table public.tourism_cards enable row level security;
grant select, insert, update, delete on public.tourism_cards to service_role;

drop trigger if exists trg_tourism_cards_updated_at on public.tourism_cards;
create trigger trg_tourism_cards_updated_at
  before update on public.tourism_cards
  for each row execute function public.set_updated_at();

-- Seed: tourism_cards
insert into public.tourism_cards (id, title, trip_type, description, image_url, sort_order) values ('tour-card-1', 'Airport Transfers', 'Airport Transfer', 'Punctual meet-and-greet pickups and drop-offs at Bandaranaike International Airport (CMB), day or night.', '/images/toyota-aqua.jpg', 1) on conflict (id) do nothing;
insert into public.tourism_cards (id, title, trip_type, description, image_url, sort_order) values ('tour-card-2', 'Hotel Transfers', 'Hotel Transfer', 'Direct, air-conditioned point-to-point transfers between Colombo, coastal resorts, and hill-country stays.', '/images/destinations/hero/galle-fort.webp', 2) on conflict (id) do nothing;
insert into public.tourism_cards (id, title, trip_type, description, image_url, sort_order) values ('tour-card-3', 'Private Day Tours', 'Private Day Tour', 'Flexible single-day excursions tailored to your pace with an experienced local chauffeur.', '/images/destinations/destinations/kandy-temple.webp', 3) on conflict (id) do nothing;
insert into public.tourism_cards (id, title, trip_type, description, image_url, sort_order) values ('tour-card-4', 'Family Trips', 'Family Trip', 'Generous cabin seating and luggage space for relaxed multi-generational travel across the island.', '/images/toyota-hiace.jpg', 4) on conflict (id) do nothing;
insert into public.tourism_cards (id, title, trip_type, description, image_url, sort_order) values ('tour-card-5', 'Multi-Day Tours', 'Multi-Day Tour', 'Custom multi-stop itineraries connecting cultural heritage, misty tea estates, and golden beaches.', '/images/tourism-highlands.jpg', 5) on conflict (id) do nothing;
insert into public.tourism_cards (id, title, trip_type, description, image_url, sort_order) values ('tour-card-6', 'Island-Wide Transport', 'Island-Wide Transport', 'Dedicated chauffeur-driven transport available across every province with transparent route quotations.', '/images/destinations/hero/sigiriya.webp', 6) on conflict (id) do nothing;
