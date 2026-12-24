-- =============================================================================
-- Migration 11: Fully Editable /rent-a-car Page
--   public.rent_a_car_page   one-row table holding every heading, button label, notice,
--                            calculator text, reservation-form label, WhatsApp message line,
--                            requirement answer and vehicle-page wording of /rent-a-car
--                            and /rent-a-car/<vehicle>.
-- FAQs for this page reuse public.faqs (created in migration 10); there is nothing else to add.
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Paste -> Run.
-- Choose "Run and enable RLS" if Supabase asks (the script enables it itself, below).
-- Safe to re-run (idempotent; NEVER overwrites text you edited in the Admin Panel;
-- re-running only adds new text keys that are missing).
-- Requires: supabase/schema.sql and migrations 01-10 already applied.
-- =============================================================================

create table if not exists public.rent_a_car_page (
  id         text primary key default 'default' check (id = 'default'),
  content    jsonb not null default '{}'::jsonb check (jsonb_typeof(content) = 'object'),
  updated_at timestamptz not null default now(),
  constraint chk_rent_a_car_page_size check (pg_column_size(content) <= 131072)
);

drop trigger if exists trg_rent_a_car_page_updated_at on public.rent_a_car_page;
create trigger trg_rent_a_car_page_updated_at
  before update on public.rent_a_car_page
  for each row execute function public.set_updated_at();

-- Seed with the exact wording the page shows today.
-- (jsonb_build_object accepts at most 100 arguments, so the object is built in parts joined with ||.)
insert into public.rent_a_car_page (id, content)
values (
  'default',
  jsonb_build_object(
    'heroReserveLabel', 'Reserve Vehicle',
    'heroDetailsOpenLabel', 'View Details',
    'heroDetailsCloseLabel', 'Hide Details',
    'perDayLabel', '/ day',
    'noPriceLabel', 'Price on request',
    'detailsSpecTransmission', 'Transmission',
    'detailsSpecCapacity', 'Passenger Capacity',
    'detailsSpecPowertrain', 'Powertrain',
    'detailsSpecAc', 'Air Conditioning',
    'detailsSpecLuggage', 'Luggage',
    'detailsSpecPrice', 'Daily Rental Price',
    'detailsConditionsHeading', 'Rental Conditions',
    'detailsReserveLabel', 'Reserve {vehicle}',
    'stat1Label', 'Available Rental Vehicles',
    'stat2Value', '04',
    'stat2Label', 'Passenger Capacity',
    'stat3Value', 'Automatic',
    'stat3Label', 'Transmission',
    'stat4Value', 'Hybrid',
    'stat4Label', 'Powertrain',
    'fleetHeading', 'FIND YOUR
PERFECT RIDE.',
    'fleetLead', 'Choose a vehicle that fits your journey.',
    'fleetReserveLabel', 'Reserve Vehicle',
    'fleetDetailsLabel', 'Full details',
    'calcHeading', 'KNOW YOUR PRICE
BEFORE YOU GO.',
    'calcCurrency', 'LKR',
    'calcDailyRateLabel', 'Daily Rate',
    'calcSelectLabel', 'Select Vehicle',
    'calcPickupLabel', 'Pickup Date',
    'calcReturnLabel', 'Return Date',
    'calcDurationLabel', 'Rental Duration',
    'calcDayWord', 'day',
    'calcDaysWord', 'days',
    'calcTick1', '1 day',
    'calcTick2', '7 days',
    'calcTick3', '14 days',
    'calcTick4', '30 days',
    'calcTotalLabel', 'Estimated Rental Total',
    'calcNote', 'This is an indicative estimate—a refundable security deposit and any delivery arrangements are confirmed in your final booking quotation.',
    'calcContinueLabel', 'Continue to Reservation'
  ) ||
  jsonb_build_object(
    'calcNoPriceNote', 'A price for this vehicle is available on request. Choose another vehicle for an instant estimate, or continue and our team will send you a quotation.',
    'reserveHeading', 'RESERVE YOUR VEHICLE',
    'stepLabel', 'Step {step} of {total}',
    'step0Title', 'Who is renting the vehicle?',
    'step0Text', 'Your selected vehicle and dates are already loaded on the right.',
    'nameLabel', 'Full name *',
    'namePlaceholder', 'Your full name',
    'phoneLabel', 'Phone / WhatsApp *',
    'phonePlaceholder', '+94 7X XXX XXXX',
    'emailLabel', 'Email (optional)',
    'emailPlaceholder', 'you@example.com',
    'step1Title', 'Driver verification details',
    'step1Text', 'Required for self-drive vehicle release and agreement preparation.',
    'nicLabel', 'NIC or Passport Number *',
    'nicPlaceholder', 'National ID or Passport number',
    'addressLabel', 'Residential Address *',
    'addressPlaceholder', 'Street, city',
    'step2Title', 'Confirm pickup & return details',
    'step2Text', 'Dates from the calculator are preserved — adjust if needed.',
    'defaultPickupTime', '09:00',
    'defaultReturnTime', '18:00',
    'pickupDateLabel', 'Pickup Date *',
    'pickupTimeLabel', 'Pickup Time',
    'returnDateLabel', 'Return Date *',
    'returnTimeLabel', 'Return Time',
    'pickupLocationLabel', 'Pickup Location *',
    'pickupHubs', 'Ambalangoda Office
Colombo
Bandaranaike Airport (CMB)
Galle',
    'pickupOtherLabel', 'Other location',
    'pickupOtherPlaceholder', 'Enter pickup address or landmark',
    'returnLocationLabel', 'Return Location (leave blank if same)',
    'returnLocationPlaceholder', 'Same as pickup location',
    'step3Title', 'Private ID document upload',
    'step3Text', 'Stored privately in an access-controlled directory for rental verification only—never public or embedded in PDFs.',
    'uploadFrontLabel', 'NIC / Passport Front',
    'uploadBackLabel', 'NIC / Driving License Back',
    'uploadHint', 'JPG, PNG or PDF / max 5 MB',
    'uploadTapLabel', 'Tap to upload file',
    'uploadRemoveLabel', 'Remove',
    'uploadPrivateLabel', 'Private verification upload',
    'consentText', 'I understand documents are not stored on this website and I will share verification photos directly in WhatsApp when confirming my rental.'
  ) ||
  jsonb_build_object(
    'step4Title', 'Review & submit request',
    'step4Text', 'Confirming prepares your WhatsApp reservation message so you can send it directly to GA Tours.',
    'notesLabel', 'Optional notes',
    'notesPlaceholder', 'Flight number, preferred handover note, etc.',
    'confirmText', 'I confirm the details above are accurate and understand that final pricing & availability are confirmed by GA Tours.',
    'backLabel', 'Back',
    'continueLabel', 'Continue',
    'submitLabel', 'Submit Reservation',
    'submittingLabel', 'Submitting...',
    'errNamePhone', 'Please enter your full name and phone or WhatsApp number.',
    'errNicAddress', 'Please enter your residential address and NIC or passport number.',
    'errDates', 'Please confirm your pickup and return dates.',
    'errPickup', 'Please select or enter a pickup location.',
    'errConsent', 'Please confirm document privacy consent to proceed.',
    'errConfirm', 'Please confirm that your reservation details are accurate.',
    'successRefLabel', 'Reference',
    'referencePrefix', 'GAT-RNT',
    'successText', 'Your self-drive rental message is ready. Continue directly on WhatsApp to confirm availability and handover details with our team.',
    'successDocsNote', 'Please attach your NIC / Passport photos directly in the WhatsApp chat.',
    'successButton', 'Confirm via WhatsApp',
    'sumModel', 'Model',
    'sumColor', 'Color',
    'sumDates', 'Dates',
    'sumDuration', 'Duration',
    'sumTotal', 'Estimated Total',
    'sumPickup', 'Pickup',
    'sumCustomer', 'Customer',
    'sumVehicle', 'Vehicle',
    'sumNotSet', 'Not set',
    'sumDisclaimer', 'Indicative estimate only. Final quotation and refundable security deposit are confirmed directly by GA Tours.',
    'whatsappGreeting', 'Hello GA Tours, I would like to reserve a self-drive rental.',
    'msgRef', 'Ref',
    'msgVehicle', 'Vehicle',
    'msgDates', 'Dates',
    'msgPickup', 'Pickup',
    'msgReturn', 'Return',
    'msgName', 'Name',
    'msgPhone', 'Phone',
    'msgEmail', 'Email',
    'msgAddress', 'Address'
  ) ||
  jsonb_build_object(
    'msgNic', 'NIC / Passport',
    'msgDocsNote', 'Note: I will attach my NIC/Passport photos in this chat.',
    'msgNotes', 'Notes',
    'faqHeading', 'FREQUENTLY ASKED QUESTIONS',
    'reqEligibilityQ', 'Driver eligibility',
    'reqEligibilityA', 'Hirers must hold a valid Sri Lankan Driving License or a recognized International Driving Permit for visitors, along with a contactable local phone number and residential address.',
    'reqDocumentsQ', 'Required documents',
    'reqDocumentsA', 'Valid driving license, National Identity Card (NIC) or Passport (front and back copies), and residential address.',
    'reqDepositQ', 'Security deposit & rental conditions',
    'reqDepositA', 'A refundable security deposit applies to self-drive rentals—exact terms are communicated transparently before confirmation. Vehicles should be driven safely in accordance with local traffic regulations and returned in clean, undamaged condition.',
    'vdBackLabel', 'Back to Rent a Car',
    'vdCtaLabel', 'Estimate Transport',
    'vdSecondaryCtaLabel', 'Reserve Vehicle',
    'vdWhatsappLabel', 'WhatsApp Inquiry',
    'vdWhatsappMessage', 'Hello {company}, I would like to inquire about the {vehicle}.',
    'vdNoPriceLabel', 'Custom Quotation',
    'vdSpecsHeading', 'Specifications',
    'vdFeaturesHeading', 'Features',
    'vdAboutHeading', 'About This Vehicle',
    'vdRelatedHeading', 'More in Rent a Car',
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
    'ariaShowcase', '{vehicle} Interactive Showroom',
    'ariaPrev', 'Previous vehicle',
    'ariaNext', 'Next vehicle',
    'ariaColors', 'Select vehicle color',
    'ariaStats', 'Rent a Car Fleet Highlights',
    'ariaSummary', 'Live reservation summary',
    'altVehicleColor', '{vehicle} in {color}'
  )
)
on conflict (id) do update
  -- Row already exists: add any NEW keys, but keep every value you already edited
  -- (existing values win).
  set content = excluded.content || public.rent_a_car_page.content;

-- Lock the table down exactly like migration 07 (server-side service_role only).
do $$
declare
  tbl text := 'rent_a_car_page';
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
