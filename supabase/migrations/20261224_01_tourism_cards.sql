-- =============================================================================
-- Migration 01: Tourism Cards ("Your Journey, Your Way" cards on /tourism)
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Paste -> Run.
-- Safe to re-run: uses IF NOT EXISTS and ON CONFLICT DO NOTHING.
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

insert into public.tourism_cards (id, title, trip_type, description, image_url, sort_order) values
  ('tour-card-1', 'Airport Transfers', 'Airport Transfer', 'Punctual meet-and-greet pickups and drop-offs at Bandaranaike International Airport (CMB), day or night.', '/images/toyota-aqua.jpg', 1),
  ('tour-card-2', 'Hotel Transfers', 'Hotel Transfer', 'Direct, air-conditioned point-to-point transfers between Colombo, coastal resorts, and hill-country stays.', '/images/destinations/hero/galle-fort.webp', 2),
  ('tour-card-3', 'Private Day Tours', 'Private Day Tour', 'Flexible single-day excursions tailored to your pace with an experienced local chauffeur.', '/images/destinations/destinations/kandy-temple.webp', 3),
  ('tour-card-4', 'Family Trips', 'Family Trip', 'Generous cabin seating and luggage space for relaxed multi-generational travel across the island.', '/images/toyota-hiace.jpg', 4),
  ('tour-card-5', 'Multi-Day Tours', 'Multi-Day Tour', 'Custom multi-stop itineraries connecting cultural heritage, misty tea estates, and golden beaches.', '/images/tourism-highlands.jpg', 5),
  ('tour-card-6', 'Island-Wide Transport', 'Island-Wide Transport', 'Dedicated chauffeur-driven transport available across every province with transparent route quotations.', '/images/destinations/hero/sigiriya.webp', 6)
on conflict (id) do nothing;
