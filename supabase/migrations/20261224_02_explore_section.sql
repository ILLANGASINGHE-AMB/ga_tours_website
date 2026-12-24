-- =============================================================================
-- Migration 02: Explore Sri Lanka Section Settings (Homepage heading & CTA)
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Paste -> Run.
-- Safe to re-run: uses IF NOT EXISTS and ON CONFLICT DO NOTHING.
-- =============================================================================

create table if not exists public.explore_section (
  id             text primary key default 'default' check (id = 'default'),
  heading        text not null default 'Explore Sri Lanka',
  view_all_label text not null default 'View All',
  updated_at     timestamptz not null default now()
);

alter table public.explore_section enable row level security;
grant select, insert, update, delete on public.explore_section to service_role;

drop trigger if exists trg_explore_section_updated_at on public.explore_section;
create trigger trg_explore_section_updated_at
  before update on public.explore_section
  for each row execute function public.set_updated_at();

insert into public.explore_section (id, heading, view_all_label)
values ('default', 'Explore Sri Lanka', 'View All')
on conflict (id) do nothing;
