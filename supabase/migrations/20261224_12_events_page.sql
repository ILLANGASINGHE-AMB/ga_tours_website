-- =============================================================================
-- Migration 12: Fully Editable /wedding-and-events Page
--   public.events_page       one-row table holding every heading, button label, notice,
--                            inquiry-form label, WhatsApp message line and vehicle-page
--                            wording of /wedding-and-events and /wedding-and-events/<vehicle>.
-- FAQs for this page reuse public.faqs (created in migration 10) and the hero title reuses
-- public.vehicles.hero_headline (also migration 10); there is nothing else to add.
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Paste -> Run.
-- Choose "Run and enable RLS" if Supabase asks (the script enables it itself, below).
-- Safe to re-run (idempotent; NEVER overwrites text you edited in the Admin Panel;
-- re-running only adds new text keys that are missing).
-- Requires: supabase/schema.sql and migrations 01-11 already applied.
-- =============================================================================

create table if not exists public.events_page (
  id         text primary key default 'default' check (id = 'default'),
  content    jsonb not null default '{}'::jsonb check (jsonb_typeof(content) = 'object'),
  updated_at timestamptz not null default now(),
  constraint chk_events_page_size check (pg_column_size(content) <= 131072)
);

drop trigger if exists trg_events_page_updated_at on public.events_page;
create trigger trg_events_page_updated_at
  before update on public.events_page
  for each row execute function public.set_updated_at();

-- Seed with the exact wording the page shows today.
-- (jsonb_build_object accepts at most 100 arguments, so the object is built in parts joined with ||.)
insert into public.events_page (id, content)
values (
  'default',
  jsonb_build_object(
    'heroCtaLabel', 'Request a Quote',
    'occasionsHeading', 'Every Special Occasion',
    'occasionCtaLabel', 'Inquire for this occasion',
    'planHeading', 'Plan Your Special Day',
    'planLead', 'Tell us about your occasion, and we''ll prepare a personalized transport quotation.',
    'faqHeading', 'Frequently Asked Questions',
    'quoteNotice', 'Quotations are tailored to your ceremony timing, venue route, waiting hours, and optional ribbon presentation.',
    'successRefLabel', 'Reference',
    'referencePrefix', 'GAT-EVT',
    'successTitle', 'Your quotation request is ready',
    'successText', 'Open WhatsApp with your prefilled event schedule so our team can share a tailored quotation for your occasion.',
    'successNotice', 'Your quotation message is ready. Send it via WhatsApp below to receive a tailored quote from our team.',
    'whatsappButtonLabel', 'Continue on WhatsApp',
    'vehicleLabel', 'Preferred Vehicle',
    'nameLabel', 'Full Name *',
    'namePlaceholder', 'Your full name',
    'phoneLabel', 'Phone / WhatsApp *',
    'phonePlaceholder', '+94 7X XXX XXXX',
    'emailLabel', 'Email Address',
    'emailPlaceholder', 'you@example.com',
    'eventTypeLabel', 'Event Type',
    'dateLabel', 'Event Date',
    'durationLabel', 'Required Duration',
    'venueLabel', 'Event Venue',
    'venuePlaceholder', 'Hotel, hall, or ceremony venue',
    'pickupLabel', 'Pickup Location',
    'pickupPlaceholder', 'Residence, dressing venue, or hotel',
    'notesLabel', 'Special Arrangements & Ribbon Styling',
    'notesPlaceholder', 'Preferred ribbon color, photography stops, multiple pickups...',
    'submitLabel', 'Request a Quotation',
    'submittingLabel', 'Sending Request...',
    'requiredError', 'Please enter your full name and phone or WhatsApp number.',
    'durationOptions', '4 Hours
6 Hours
8 Hours
Full Day
Multi-Day
Not decided yet',
    'durationDefault', '8 Hours',
    'whatsappGreeting', 'Hello GA Tours, I would like a wedding / event quotation.',
    'msgRef', 'Ref',
    'msgVehicle', 'Vehicle',
    'msgOccasion', 'Occasion',
    'msgDate', 'Date',
    'msgDuration', 'Duration'
  ) ||
  jsonb_build_object(
    'msgPickup', 'Pickup',
    'msgVenue', 'Venue',
    'msgName', 'Name',
    'msgPhone', 'Phone',
    'msgEmail', 'Email',
    'msgNotes', 'Notes',
    'vdBackLabel', 'Back to Wedding & Events',
    'vdCtaLabel', 'Request a Quote',
    'vdWhatsappLabel', 'WhatsApp Inquiry',
    'vdWhatsappMessage', 'Hello {company}, I would like to inquire about the {vehicle}.',
    'vdNoPriceLabel', 'Custom Quotation',
    'vdSpecsHeading', 'Specifications',
    'vdFeaturesHeading', 'Features',
    'vdAboutHeading', 'About This Vehicle',
    'vdRelatedHeading', 'More in Wedding & Events',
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
    'vdNotFoundButton', 'Back to Fleet',
    'vdDetailsAria', 'Vehicle details',
    'ariaShowcase', 'GA Tours Weddings and Events Vehicle Showcase',
    'ariaPrev', 'Previous event vehicle',
    'ariaNext', 'Next event vehicle',
    'ariaChoose', 'Choose event vehicle',
    'ariaScrollLeft', 'Scroll occasions left',
    'ariaScrollRight', 'Scroll occasions right'
  )
)
on conflict (id) do update
  -- Row already exists: add any NEW keys, but keep every value you already edited
  -- (existing values win).
  set content = excluded.content || public.events_page.content;

-- Lock the table down exactly like migration 07 (server-side service_role only).
do $$
declare
  tbl text := 'events_page';
begin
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
end
$$;
