/**
 * Editable wording for the /tourism page.
 * Stored in `public.tourism_page.content` (migration 10). Every key falls back to the default below,
 * so the page keeps working before the migration is run or when a key is left empty.
 */

export interface TourismPageContent {
  heroCtaLabel: string;
  servicesHeading: string;
  destinationsHeading: string;
  destinationCtaLabel: string;
  inquiryHeading: string;
  faqHeading: string;
  quoteNoticeTitle: string;
  quoteNoticeText: string;
  vehicleLabel: string;
  nameLabel: string;
  namePlaceholder: string;
  phoneLabel: string;
  phonePlaceholder: string;
  emailLabel: string;
  emailPlaceholder: string;
  tripTypeLabel: string;
  passengersLabel: string;
  passengersPlaceholder: string;
  pickupLabel: string;
  pickupPlaceholder: string;
  routeLabel: string;
  routePlaceholder: string;
  travelDateLabel: string;
  returnDateLabel: string;
  notesLabel: string;
  notesPlaceholder: string;
  submitLabel: string;
  submittingLabel: string;
  requiredError: string;
  successTitle: string;
  successText: string;
  successNotice: string;
  whatsappButtonLabel: string;
  whatsappGreeting: string;
  referenceLabel: string;
  referencePrefix: string;
  msgReferenceLabel: string;
  msgVehicleLabel: string;
  msgTripTypeLabel: string;
  msgPassengersLabel: string;
  msgPickupLabel: string;
  msgDestinationLabel: string;
  msgStartDateLabel: string;
  msgEndDateLabel: string;
  msgNameLabel: string;
  msgPhoneLabel: string;
  msgEmailLabel: string;
  msgNotesLabel: string;
  ariaShowcase: string;
  ariaPrev: string;
  ariaNext: string;
  ariaChoose: string;
  ariaHighlights: string;
  ariaScrollLeft: string;
  ariaScrollRight: string;
  vdBackLabel: string;
  vdCtaLabel: string;
  vdWhatsappLabel: string;
  vdWhatsappMessage: string;
  vdNoPriceLabel: string;
  vdDetailsAria: string;
  vdSpecsHeading: string;
  vdFeaturesHeading: string;
  vdAboutHeading: string;
  vdRelatedHeading: string;
  vdSpecCapacity: string;
  vdSpecTransmission: string;
  vdSpecFuel: string;
  vdSpecColor: string;
  vdSpecLuggage: string;
  vdSpecAc: string;
  vdSpecDriver: string;
  vdSpecYear: string;
  vdNotFoundTitle: string;
  vdNotFoundText: string;
  vdNotFoundButton: string;
}

export const DEFAULT_TOURISM_PAGE: TourismPageContent = {
  heroCtaLabel: "Plan Your Journey",
  servicesHeading: "Your Journey, Your Way",
  destinationsHeading: "Where Would You Like to Go?",
  destinationCtaLabel: "Plan a journey here",
  inquiryHeading: "Plan Your Private Journey",
  faqHeading: "Frequently Asked Questions",
  quoteNoticeTitle: "Custom Quotation:",
  quoteNoticeText:
    "Because routes, distances, and sightseeing stops vary across Sri Lanka, every tourism journey is quoted transparently based on your exact itinerary.",
  vehicleLabel: "Preferred Vehicle",
  nameLabel: "Full Name *",
  namePlaceholder: "Your full name",
  phoneLabel: "Phone / WhatsApp *",
  phonePlaceholder: "+94 7X XXX XXXX",
  emailLabel: "Email",
  emailPlaceholder: "you@example.com",
  tripTypeLabel: "Trip Type",
  passengersLabel: "Passenger Count",
  passengersPlaceholder: "e.g. 4 adults, 2 children",
  pickupLabel: "Pickup Location",
  pickupPlaceholder: "CMB Airport, Colombo, hotel...",
  routeLabel: "Destination / Route",
  routePlaceholder: "e.g. Sigiriya → Kandy → Ella → Galle",
  travelDateLabel: "Travel Date",
  returnDateLabel: "Return Date",
  notesLabel: "Special Requirements",
  notesPlaceholder: "Flight number, luggage notes, child seat, preferred stops...",
  submitLabel: "Request a Travel Quote",
  submittingLabel: "Sending Request...",
  requiredError: "Please enter your full name and phone or WhatsApp number.",
  successTitle: "Your private journey request is ready",
  successText:
    "Press below to open WhatsApp with your prefilled route details so our team can reply promptly with your custom quotation.",
  successNotice:
    "Your itinerary message is ready. Continue on WhatsApp below so our team can confirm availability and pricing.",
  whatsappButtonLabel: "Continue on WhatsApp",
  whatsappGreeting: "Hello GA Tours, I would like a private tour / transfer quotation.",
  referenceLabel: "Reference",
  referencePrefix: "GAT-TUR",
  msgReferenceLabel: "Ref",
  msgVehicleLabel: "Vehicle",
  msgTripTypeLabel: "Trip type",
  msgPassengersLabel: "Passengers",
  msgPickupLabel: "Pickup",
  msgDestinationLabel: "Destination",
  msgStartDateLabel: "Start date",
  msgEndDateLabel: "End date",
  msgNameLabel: "Name",
  msgPhoneLabel: "Phone",
  msgEmailLabel: "Email",
  msgNotesLabel: "Notes",
  ariaShowcase: "GA Tours Tourism Vehicle Showcase",
  ariaPrev: "Previous tourism vehicle",
  ariaNext: "Next tourism vehicle",
  ariaChoose: "Choose tourism vehicle",
  ariaHighlights: "Service highlights",
  ariaScrollLeft: "Scroll destinations left",
  ariaScrollRight: "Scroll destinations right",
  vdBackLabel: "Back to Tourism",
  vdCtaLabel: "Plan Your Journey",
  vdWhatsappLabel: "WhatsApp Inquiry",
  vdWhatsappMessage: "Hello {company}, I would like to inquire about the {vehicle}.",
  vdNoPriceLabel: "Custom Quotation",
  vdDetailsAria: "Vehicle details",
  vdSpecsHeading: "Specifications",
  vdFeaturesHeading: "Features",
  vdAboutHeading: "About This Vehicle",
  vdRelatedHeading: "More in Tourism",
  vdSpecCapacity: "Passenger Capacity",
  vdSpecTransmission: "Transmission",
  vdSpecFuel: "Fuel Type",
  vdSpecColor: "Exterior Color",
  vdSpecLuggage: "Luggage",
  vdSpecAc: "Air Conditioning",
  vdSpecDriver: "Driver Option",
  vdSpecYear: "Model Year",
  vdNotFoundTitle: "Vehicle not found",
  vdNotFoundText: "This vehicle may be archived or unavailable.",
  vdNotFoundButton: "Back to Fleet",
};

export const TOURISM_PAGE_KEYS = Object.keys(DEFAULT_TOURISM_PAGE) as (keyof TourismPageContent)[];

/** Combine stored values with defaults; empty or non-string values fall back to the default wording. */
export function mergeTourismPage(stored?: Partial<Record<string, unknown>> | null): TourismPageContent {
  const out = { ...DEFAULT_TOURISM_PAGE };
  if (!stored || typeof stored !== "object") return out;
  for (const key of TOURISM_PAGE_KEYS) {
    const v = stored[key];
    if (typeof v === "string" && v.trim() !== "") out[key] = v;
  }
  return out;
}
