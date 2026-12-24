-- =============================================================================
-- Migration 08: Fully Editable Services, Service Info Sections & Custom Service Vehicles
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Paste -> Run.
-- Safe to re-run (fully idempotent; never overwrites edited Admin Panel data).
-- =============================================================================

-- 1. Add structured JSONB `sections` column to `public.services` so every service
--    can store editable info cards / editorial bands (title, description, image, points).
alter table public.services
  add column if not exists sections jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'chk_services_sections_array') then
    alter table public.services
      add constraint chk_services_sections_array check (jsonb_typeof(sections) = 'array');
  end if;
end
$$;

-- 2. Allow `public.vehicles.service` to reference ANY valid service slug (so newly created
--    custom services in Admin Panel -> Services can also have vehicles assigned & renamed).
do $$
declare
  con record;
begin
  for con in
    select conname
    from pg_constraint
    where conrelid = 'public.vehicles'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%service%'
      and conname <> 'chk_vehicles_service_fmt'
  loop
    execute format('alter table public.vehicles drop constraint %I', con.conname);
  end loop;

  if not exists (select 1 from pg_constraint where conname = 'chk_vehicles_service_fmt') then
    alter table public.vehicles
      add constraint chk_vehicles_service_fmt
      check (service ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(service) <= 80);
  end if;
end
$$;

-- 3. Allow `public.feedbacks.service` to accept custom service slugs as well (if table exists)
do $$
declare
  con record;
begin
  if to_regclass('public.feedbacks') is not null then
    for con in
      select conname
      from pg_constraint
      where conrelid = 'public.feedbacks'::regclass
        and contype = 'c'
        and pg_get_constraintdef(oid) like '%service%'
        and conname <> 'chk_feedbacks_service_fmt'
    loop
      execute format('alter table public.feedbacks drop constraint %I', con.conname);
    end loop;

    if not exists (select 1 from pg_constraint where conname = 'chk_feedbacks_service_fmt') then
      alter table public.feedbacks
        add constraint chk_feedbacks_service_fmt
        check (service ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(service) <= 80);
    end if;
  end if;
end
$$;

-- 4. Seed default `sections` for Rent a Car and Wedding & Events ONLY when still empty
update public.services
set sections = '[
  {
    "id": "rent-sec-1",
    "title": "COMFORT FOR EVERY JOURNEY",
    "description": "Every rental vehicle in our fleet is thoroughly inspected, mechanically serviced, and freshly detailed before handover—offering a quiet cabin, cold air conditioning, and easy city maneuvering.",
    "image": "/images/suzuki-wagon-r-01.jpg",
    "points": [
      "Automatic transmission & cold climate-control AC",
      "Fuel-efficient hybrid powertrain for daily commutes",
      "Sanitized interior with Bluetooth audio & reverse camera"
    ]
  },
  {
    "id": "rent-sec-2",
    "title": "FREEDOM TO EXPLORE",
    "description": "Move on your own schedule across Ambalangoda, Colombo, Galle, and coastal routes without waiting on fixed transport windows. Ideal for business visits, errands, and relaxed weekend escapes.",
    "image": "/images/suzuki-wagon-r-02.jpg",
    "points": [
      "Flexible daily, multi-day, and weekly rental durations",
      "Spacious folding rear seats for luggage & errands",
      "Direct local support from our Ambalangoda & Colombo team"
    ]
  },
  {
    "id": "rent-sec-3",
    "title": "SIMPLE RENTAL PROCESS",
    "description": "Estimate your trip below, submit your reservation request, and confirm handover directly via WhatsApp with clear, upfront terms.",
    "image": "/images/hero-sri-lanka.jpg",
    "points": [
      "Fast eligibility check & straightforward handover",
      "Instant booking reference & clear cost estimate",
      "Transparent quotation confirmed before collection"
    ]
  }
]'::jsonb
where slug = 'rent-a-car'
  and (sections is null or sections = '[]'::jsonb);

update public.services
set sections = '[
  {
    "id": "evt-sec-1",
    "title": "Wedding Car Hire",
    "description": "A memorable arrival for your most important day.",
    "image": "/images/mercedes-benz-sedan.jpg"
  },
  {
    "id": "evt-sec-2",
    "title": "Bridal Transport",
    "description": "Comfortable and elegant transportation for the bride.",
    "image": "/images/toyota-prado.jpg"
  },
  {
    "id": "evt-sec-3",
    "title": "Photography Transport",
    "description": "Beautiful vehicles for wedding and engagement photoshoots.",
    "image": "/images/mercedes-benz-sedan.jpg"
  },
  {
    "id": "evt-sec-4",
    "title": "Corporate Events",
    "description": "Professional transportation for business occasions.",
    "image": "/images/toyota-prado.jpg"
  },
  {
    "id": "evt-sec-5",
    "title": "VIP Transport",
    "description": "Discreet and comfortable executive travel.",
    "image": "/images/mercedes-benz-sedan.jpg"
  },
  {
    "id": "evt-sec-6",
    "title": "Special Occasions",
    "description": "Luxury transportation for celebrations and anniversaries.",
    "image": "/images/toyota-prado.jpg"
  }
]'::jsonb
where slug = 'wedding-and-events'
  and (sections is null or sections = '[]'::jsonb);
