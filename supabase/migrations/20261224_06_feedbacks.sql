-- =============================================================================
-- Migration 06: Customer Feedbacks Table (name, email, feedback, star ratings)
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Paste -> Run.
-- Safe to re-run: uses IF NOT EXISTS and ON CONFLICT DO NOTHING.
-- RLS locked to service_role so visitor emails are NEVER exposed publicly.
-- =============================================================================

create table if not exists public.feedbacks (
  id            text primary key,
  name          text not null,
  email         text not null default '',
  location      text not null default 'Sri Lanka',
  service       text not null default 'rent-a-car' check (service in ('rent-a-car', 'tourism', 'wedding-and-events')),
  rating        integer not null check (rating between 1 and 5),
  feedback      text not null,
  status        text not null default 'Pending' check (status in ('Pending', 'Approved', 'Rejected')),
  published     boolean not null default false,
  consent_given boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists idx_feedbacks_live on public.feedbacks (published, status, created_at desc);

alter table public.feedbacks enable row level security;
grant select, insert, update, delete on public.feedbacks to service_role;

drop trigger if exists trg_feedbacks_updated_at on public.feedbacks;
create trigger trg_feedbacks_updated_at
  before update on public.feedbacks
  for each row execute function public.set_updated_at();

insert into public.feedbacks (id, name, email, location, service, rating, feedback, status, published, consent_given) values
  ('test-1', 'Kasun Perera', '', 'Colombo', 'rent-a-car', 5, 'Booked the white Suzuki Wagon R for a four-day city trip. Spotless car, super easy WhatsApp booking flow, and very responsive team from pickup to return.', 'Approved', true, true),
  ('test-2', 'Sarah & Daniel M.', '', 'London, UK', 'tourism', 5, 'Our family hired the Toyota HiAce for an airport pickup and tour through Kandy and Ella. Comfortable seats, punctual driver, and zero stress throughout the entire trip.', 'Approved', true, true),
  ('test-3', 'Nadeesha Jayawardena', '', 'Galle', 'wedding-and-events', 5, 'The black Mercedes-Benz arrived early, impeccably polished, and with our exact ribbon color. Truly added elegance to our wedding day!', 'Approved', true, true)
on conflict (id) do nothing;
