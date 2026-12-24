-- =============================================================================
-- Migration 10: Fully Editable /tourism Page
--   1. public.tourism_page      one-row table holding every heading, button label,
--                               notice and inquiry-form label shown on /tourism
--   2. public.vehicles          new `hero_headline` column (per-vehicle hero title)
--   3. public.faqs              editable FAQs (shown on /tourism, /rent-a-car and
--                               /wedding-and-events; `service` = 'general' shows on all)
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Paste -> Run.
-- Safe to re-run (idempotent; NEVER overwrites text you edited in the Admin Panel;
-- re-running only adds new text keys that are missing).
-- Requires: supabase/schema.sql and migrations 01-09 already applied.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. tourism_page  (single row, id = 'default')
--    `content` is a flat JSON object of strings. The website falls back to its
--    built-in wording for any key that is missing, so partial content is fine.
-- -----------------------------------------------------------------------------
create table if not exists public.tourism_page (
  id         text primary key default 'default' check (id = 'default'),
  content    jsonb not null default '{}'::jsonb check (jsonb_typeof(content) = 'object'),
  updated_at timestamptz not null default now(),
  constraint chk_tourism_page_size check (pg_column_size(content) <= 65536)
);

drop trigger if exists trg_tourism_page_updated_at on public.tourism_page;
create trigger trg_tourism_page_updated_at
  before update on public.tourism_page
  for each row execute function public.set_updated_at();

insert into public.tourism_page (id, content)
values (
  'default',
  jsonb_build_object(
    -- Hero
    'heroCtaLabel',          'Plan Your Journey',
    -- Section headings
    'servicesHeading',       'Your Journey, Your Way',
    'destinationsHeading',   'Where Would You Like to Go?',
    'destinationCtaLabel',   'Plan a journey here',
    'inquiryHeading',        'Plan Your Private Journey',
    'faqHeading',            'Frequently Asked Questions',
    -- Quotation notice (left side of the inquiry card)
    'quoteNoticeTitle',      'Custom Quotation:',
    'quoteNoticeText',       'Because routes, distances, and sightseeing stops vary across Sri Lanka, every tourism journey is quoted transparently based on your exact itinerary.',
    -- Inquiry form
    'vehicleLabel',          'Preferred Vehicle',
    'nameLabel',             'Full Name *',
    'namePlaceholder',       'Your full name',
    'phoneLabel',            'Phone / WhatsApp *',
    'phonePlaceholder',      '+94 7X XXX XXXX',
    'emailLabel',            'Email',
    'emailPlaceholder',      'you@example.com',
    'tripTypeLabel',         'Trip Type',
    'passengersLabel',       'Passenger Count',
    'passengersPlaceholder', 'e.g. 4 adults, 2 children',
    'pickupLabel',           'Pickup Location',
    'pickupPlaceholder',     'CMB Airport, Colombo, hotel...',
    'routeLabel',            'Destination / Route',
    'routePlaceholder',      'e.g. Sigiriya → Kandy → Ella → Galle',
    'travelDateLabel',       'Travel Date',
    'returnDateLabel',       'Return Date',
    'notesLabel',            'Special Requirements',
    'notesPlaceholder',      'Flight number, luggage notes, child seat, preferred stops...',
    'submitLabel',           'Request a Travel Quote',
    'submittingLabel',       'Sending Request...',
    'requiredError',         'Please enter your full name and phone or WhatsApp number.',
    -- After submit
    'successTitle',          'Your private journey request is ready',
    'successText',           'Press below to open WhatsApp with your prefilled route details so our team can reply promptly with your custom quotation.',
    'successNotice',         'Your itinerary message is ready. Continue on WhatsApp below so our team can confirm availability and pricing.',
    'whatsappButtonLabel',   'Continue on WhatsApp',
    -- First line of the WhatsApp message customers send
    'whatsappGreeting',      'Hello GA Tours, I would like a private tour / transfer quotation.',
    -- Success screen + the wording of each line in that WhatsApp message
    'referenceLabel',        'Reference',
    'referencePrefix',       'GAT-TUR',
    'msgReferenceLabel',     'Ref',
    'msgVehicleLabel',       'Vehicle',
    'msgTripTypeLabel',      'Trip type',
    'msgPassengersLabel',    'Passengers',
    'msgPickupLabel',        'Pickup',
    'msgDestinationLabel',   'Destination',
    'msgStartDateLabel',     'Start date',
    'msgEndDateLabel',       'End date',
    'msgNameLabel',          'Name',
    'msgPhoneLabel',         'Phone',
    'msgEmailLabel',         'Email',
    'msgNotesLabel',         'Notes'
  )
  -- jsonb_build_object accepts at most 100 arguments, so the rest is joined with ||
  || jsonb_build_object(
    -- Screen-reader labels on /tourism, and the wording of each /tourism/<vehicle> page
    'ariaShowcase', 'GA Tours Tourism Vehicle Showcase',
    'ariaPrev', 'Previous tourism vehicle',
    'ariaNext', 'Next tourism vehicle',
    'ariaChoose', 'Choose tourism vehicle',
    'ariaHighlights', 'Service highlights',
    'ariaScrollLeft', 'Scroll destinations left',
    'ariaScrollRight', 'Scroll destinations right',
    'vdBackLabel', 'Back to Tourism',
    'vdCtaLabel', 'Plan Your Journey',
    'vdWhatsappLabel', 'WhatsApp Inquiry',
    'vdWhatsappMessage', 'Hello {company}, I would like to inquire about the {vehicle}.',
    'vdNoPriceLabel', 'Custom Quotation',
    'vdDetailsAria', 'Vehicle details',
    'vdSpecsHeading', 'Specifications',
    'vdFeaturesHeading', 'Features',
    'vdAboutHeading', 'About This Vehicle',
    'vdRelatedHeading', 'More in Tourism',
    'vdSpecCapacity', 'Passenger Capacity',
    'vdSpecTransmission', 'Transmission',
    'vdSpecFuel', 'Fuel Type',
    'vdSpecColor', 'Exterior Color',
    'vdSpecLuggage', 'Luggage',
    'vdSpecAc', 'Air Conditioning',
    'vdSpecDriver', 'Driver Option',
    'vdSpecYear', 'Model Year',
    'vdNotFoundTitle', 'Vehicle not found',
    'vdNotFoundText', 'This vehicle may be archived or unavailable.',
    'vdNotFoundButton', 'Back to Fleet'
  )
)
on conflict (id) do update
  -- Row already exists: add any NEW keys, but keep every value you already edited
  -- (`excluded.content || existing.content` -> existing values win).
  set content = excluded.content || public.tourism_page.content;

-- -----------------------------------------------------------------------------
-- 2. vehicles.hero_headline  (optional title shown in the /tourism hero for each vehicle;
--    empty = use the vehicle name. The hero description uses the existing `tagline`)
-- -----------------------------------------------------------------------------
alter table public.vehicles
  add column if not exists hero_headline text not null default '';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'chk_vehicles_hero_headline_len') then
    alter table public.vehicles
      add constraint chk_vehicles_hero_headline_len check (char_length(hero_headline) <= 120);
  end if;
end
$$;

-- Left empty on purpose: an empty headline keeps showing the vehicle name, exactly as the
-- site does today. Fill it in from Admin Panel -> Tourism Page -> Hero & Vehicles.

-- -----------------------------------------------------------------------------
-- 3. faqs
-- -----------------------------------------------------------------------------
create table if not exists public.faqs (
  id         text primary key check (char_length(id) between 1 and 80),
  service    text not null default 'general'
             check (service = 'general' or (service ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(service) <= 80)),
  question   text not null check (char_length(trim(question)) between 1 and 300),
  answer     text not null check (char_length(trim(answer)) between 1 and 2000),
  visible    boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_faqs_order on public.faqs (sort_order, id);
create index if not exists idx_faqs_service on public.faqs (service, visible);

drop trigger if exists trg_faqs_updated_at on public.faqs;
create trigger trg_faqs_updated_at
  before update on public.faqs
  for each row execute function public.set_updated_at();

-- Seed the current FAQs once. If you ever delete one in the Admin Panel it will NOT
-- come back unless the whole table is empty and this migration is re-run.
insert into public.faqs (id, service, question, answer, visible, sort_order)
select * from (values
  ('faq-1', 'rent-a-car', 'What documents are required to rent a Suzuki Wagon R?',
   'You will need a valid driving license, your National Identity Card (NIC) or passport (copies are checked with our team before handover), a contactable phone number, and your residential address.', true, 1),
  ('faq-3', 'rent-a-car', 'Does sending an inquiry immediately confirm my booking?',
   'No. An inquiry through WhatsApp, phone, or email is a request only. Our team confirms availability, pricing, and final terms with you directly before your booking is confirmed.', true, 3),
  ('faq-4', 'tourism', 'Can we arrange airport pickups directly from Bandaranaike International Airport (CMB)?',
   'Yes. Both our Toyota HiAce van and Toyota Aqua hybrid are available for 24/7 scheduled airport pickups and drop-offs to Colombo, Galle, Kandy, Ella, and other destinations across Sri Lanka.', true, 4),
  ('faq-5', 'wedding-and-events', 'Why are wedding and event vehicles quoted instead of fixed-priced?',
   'Every event has unique timing, routes, waiting hours, and styling needs. Requesting a quotation ensures you receive a fair, tailored price for your exact schedule.', true, 5),
  ('faq-6', 'general', 'Will WhatsApp automatically send my message?',
   'No. Opening WhatsApp prefills a short inquiry so you can review it before pressing Send.', true, 6)
) as seed(id, service, question, answer, visible, sort_order)
where not exists (select 1 from public.faqs);

-- -----------------------------------------------------------------------------
-- 4. Lock down the new tables exactly like migration 07
--    (server-side service_role only; anon / authenticated get nothing)
-- -----------------------------------------------------------------------------
do $$
declare
  tbl text;
begin
  foreach tbl in array array['tourism_page', 'faqs'] loop
    execute format('revoke all on table public.%I from public, anon, authenticated', tbl);
    execute format('grant select, insert, update, delete on table public.%I to service_role', tbl);
    execute format('alter table public.%I enable row level security', tbl);
    execute format('alter table public.%I force row level security', tbl);

    execute format('drop policy if exists "deny_anon_all" on public.%I', tbl);
    execute format(
      'create policy "deny_anon_all" on public.%I as restrictive for all to anon using (false) with check (false)',
      tbl
    );
    execute format('drop policy if exists "deny_authenticated_all" on public.%I', tbl);
    execute format(
      'create policy "deny_authenticated_all" on public.%I as restrictive for all to authenticated using (false) with check (false)',
      tbl
    );
  end loop;
end
$$;
