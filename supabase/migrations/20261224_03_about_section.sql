-- =============================================================================
-- Migration 03: About Section (text, stats & up to 5 stacked photos on /about)
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Paste -> Run.
-- Safe to re-run: uses IF NOT EXISTS and ON CONFLICT DO NOTHING.
-- =============================================================================

create table if not exists public.about_section (
  id             text primary key default 'default' check (id = 'default'),
  eyebrow        text not null default 'Our Story',
  headline       text not null default '',
  story          text not null default '',
  coverage_title text not null default 'Service Coverage',
  cta_label      text not null default 'Explore Our Fleet',
  stats          jsonb not null default '[]'::jsonb,
  photos         jsonb not null default '[]'::jsonb check (jsonb_typeof(photos) = 'array' and jsonb_array_length(photos) <= 5),
  updated_at     timestamptz not null default now()
);

alter table public.about_section enable row level security;
grant select, insert, update, delete on public.about_section to service_role;

drop trigger if exists trg_about_section_updated_at on public.about_section;
create trigger trg_about_section_updated_at
  before update on public.about_section
  for each row execute function public.set_updated_at();

insert into public.about_section (
  id,
  eyebrow,
  headline,
  story,
  coverage_title,
  cta_label,
  stats,
  photos
)
values (
  'default',
  'Our Story',
  'Trusted car rental, private tours & wedding vehicle hire across Sri Lanka.',
  E'GA Tours and Rent a Car is a customer-first mobility and tourism operator based in Ambalangoda and Galle, delivering dependable car rental Sri Lanka, private driver tourism services, airport pickup and drop-off, and luxury wedding car hire islandwide. Every vehicle in our fleet is thoroughly inspected, professionally detailed, and prepared for comfort before every journey.\n\nWhether you are picking up an economical Suzuki Wagon R for city travel, booking a spacious Toyota HiAce for a family tour from Colombo to Ella, or arriving in a chauffeured Mercedes-Benz sedan or Toyota Prado for your wedding day, our team focuses on punctuality, transparent communication, and effortless mobile booking.',
  'Service Coverage',
  'Explore Our Fleet',
  '[
    {"label": "Curated Fleet", "value": "6 Vehicles"},
    {"label": "Service Coverage", "value": "Islandwide"},
    {"label": "Support Response", "value": "< 30 mins"},
    {"label": "Customer Rating", "value": "4.9 / 5"}
  ]'::jsonb,
  '[
    {"url": "/images/tourism-highlands.jpg", "alt": "Scenic Sri Lanka tourism landscape"},
    {"url": "/images/hero-sri-lanka.jpg", "alt": "GA Tours white vehicle fleet"}
  ]'::jsonb
)
on conflict (id) do nothing;
