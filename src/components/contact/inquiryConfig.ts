import type { ServiceContent, Vehicle } from "@/types/cms";
import { formatServiceName } from "@/lib/utils";
import { hasDistinctForeignPrice } from "@/lib/pricing";

export type ServiceIntent = string;

export type ContactMethod = "WhatsApp" | "Phone call" | "Email";

export type IllustrationKey =
  | "service"
  | "destination"
  | "passengers"
  | "dates"
  | "vehicle-compact"
  | "vehicle-sedan"
  | "vehicle-suv"
  | "vehicle-luxury"
  | "location"
  | "wedding"
  | "name"
  | "contact"
  | "review"
  | "success";

export interface InquiryOption {
  value: string;
  label: string;
  hint?: string;
  illustration?: IllustrationKey;
}

export interface InquiryAnswers {
  service?: ServiceIntent;
  // Shared per-service vehicle selection (strictly filtered to vehicles of the chosen service)
  selectedVehicle?: string;
  // Tourism
  tourismDestination?: string;
  tourismPassengers?: string;
  tourismDateMode?: string;
  tourismExactDate?: string;
  tourismExperience?: string;
  // Rent a car
  rentalTravelMode?: string;
  rentalDuration?: string;
  rentalDateMode?: string;
  rentalExactDate?: string;
  rentalPickup?: string;
  rentalPickupOther?: string;
  // Weddings & Events
  eventType?: string;
  eventDateMode?: string;
  eventExactDate?: string;
  eventLocation?: string;
  eventLocationOther?: string;
  // Custom services added in Admin Panel
  customDateMode?: string;
  customExactDate?: string;
  customLocation?: string;
  customLocationOther?: string;
  // General
  generalTopic?: string;
  generalDetails?: string;
  // Shared customer details
  customerName?: string;
  contactMethod?: ContactMethod;
  contactPhone?: string;
  contactEmail?: string;
  notes?: string;
}

export type StepId =
  | "service"
  | "service-vehicle"
  | "tourism-destination"
  | "tourism-passengers"
  | "tourism-dates"
  | "tourism-experience"
  | "rental-mode"
  | "rental-duration"
  | "rental-dates"
  | "rental-pickup"
  | "event-type"
  | "event-date"
  | "event-location"
  | "custom-dates"
  | "custom-location"
  | "general-topic"
  | "customer-name"
  | "customer-contact"
  | "customer-notes"
  | "review";

export interface InquiryStepConfig {
  id: StepId;
  question: string;
  helper?: string;
  answerKey?: keyof InquiryAnswers;
  kind:
    | "choice"
    | "date-choice"
    | "location-choice"
    | "date-only"
    | "topic-choice"
    | "text"
    | "contact"
    | "notes"
    | "review";
  options?: InquiryOption[];
  placeholder?: string;
  customPlaceholder?: string;
  customAnswerKey?: keyof InquiryAnswers;
  customTriggerValue?: string;
  reviewLabel?: string;
  illustration: (answers: InquiryAnswers) => IllustrationKey;
  getSummaryValue?: (answers: InquiryAnswers) => string | undefined;
}

export const ILLUSTRATION_META: Record<
  IllustrationKey,
  { src: string; alt: string; caption: string }
> = {
  service: {
    src: "/images/contact-3d/service.webp",
    alt: "Miniature travel suitcase, touring car, and folded map",
    caption: "Tailored travel, rentals & occasions",
  },
  destination: {
    src: "/images/contact-3d/destination.webp",
    alt: "Miniature Sri Lankan landscape with tea hills, rock fortress, and palm trees",
    caption: "Curated across Sri Lanka",
  },
  passengers: {
    src: "/images/contact-3d/passengers.webp",
    alt: "Minimal architectural scale passenger figures",
    caption: "Matched for your group size",
  },
  dates: {
    src: "/images/contact-3d/dates.webp",
    alt: "Minimalist studio desk calendar with olive date marker",
    caption: "Flexible scheduling",
  },
  "vehicle-compact": {
    src: "/images/contact-3d/vehicle-compact.webp",
    alt: "Miniature pearl-ivory compact hatchback car",
    caption: "Compact & fuel-efficient",
  },
  "vehicle-sedan": {
    src: "/images/contact-3d/vehicle-sedan.webp",
    alt: "Miniature warm charcoal executive sedan",
    caption: "Refined sedan comfort",
  },
  "vehicle-suv": {
    src: "/images/contact-3d/vehicle-suv.webp",
    alt: "Miniature pearl-ivory luxury SUV",
    caption: "Spacious prestige SUV",
  },
  "vehicle-luxury": {
    src: "/images/contact-3d/vehicle-luxury.webp",
    alt: "Miniature luxury flagship vehicle on a travertine plinth",
    caption: "Signature chauffeur presentation",
  },
  location: {
    src: "/images/contact-3d/location.webp",
    alt: "Miniature brass map pin on a sculpted coastal contour disc",
    caption: "Door-to-door pickup coordination",
  },
  wedding: {
    src: "/images/contact-3d/wedding.webp",
    alt: "Miniature bridal sedan with ivory ribbon, gold rings, and floral cluster",
    caption: "Arrivals crafted for the occasion",
  },
  name: {
    src: "/images/contact-3d/name.webp",
    alt: "Minimal ivory ceramic profile sculpture in a brushed brass ring",
    caption: "Personal concierge assistance",
  },
  contact: {
    src: "/images/contact-3d/contact.webp",
    alt: "Miniature matte smartphone, message card, and linen envelope",
    caption: "Reply via your preferred channel",
  },
  review: {
    src: "/images/contact-3d/review.webp",
    alt: "Organized travel itinerary folder and clothbound passport booklet",
    caption: "Everything in one clear summary",
  },
  success: {
    src: "/images/contact-3d/success.webp",
    alt: "Completed travel itinerary folio with muted-olive confirmation seal",
    caption: "Inquiry safely received",
  },
};

export function getServiceDisplayLabel(
  slug: ServiceIntent | undefined,
  services: ServiceContent[] = []
): string {
  if (!slug) return "General Inquiry";
  if (slug === "general") return "General Inquiry";
  const found = services.find((s) => s.slug === slug);
  if (found?.title) return found.title;
  return formatServiceName(slug);
}

function inferVehicleIllustration(v?: Vehicle): IllustrationKey {
  if (!v) return "service";
  const text = `${v.name} ${v.categoryLabel} ${v.service}`.toLowerCase();
  if (/suv|prado|land\s*cruiser|montero|fortuner/.test(text)) return "vehicle-suv";
  if (/mercedes|bmw|audi|sedan|luxury|bridal|wedding/.test(text)) return "vehicle-sedan";
  if (/wagon|aqua|hatchback|compact|vitz|alto|fit/.test(text)) return "vehicle-compact";
  if (/van|hiace|kdh|coach|bus/.test(text)) return "service";
  return "vehicle-compact";
}

function formatReadableDate(isoDate?: string): string {
  if (!isoDate) return "";
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function summarizeDate(mode?: string, exactDate?: string): string | undefined {
  if (!mode) return undefined;
  if (mode === "Choose a date") {
    return exactDate ? formatReadableDate(exactDate) : undefined;
  }
  return mode;
}

function summarizeLocation(
  choice?: string,
  other?: string
): string | undefined {
  if (!choice) return undefined;
  if (choice === "Another location") {
    return other?.trim() || "Another location";
  }
  return choice;
}

/**
 * Filter active vehicles strictly to those assigned to the selected service type in the database.
 */
export function getVehiclesForService(
  vehicles: Vehicle[],
  serviceSlug?: ServiceIntent
): Vehicle[] {
  if (!serviceSlug || serviceSlug === "general") return [];
  return vehicles.filter(
    (v) => v.service === serviceSlug && v.active && !v.archived
  );
}

/**
 * Build selectable vehicle model options strictly from the vehicles saved under the selected service.
 */
export function buildServiceVehicleOptions(
  vehicles: Vehicle[],
  serviceSlug?: ServiceIntent
): InquiryOption[] {
  const matching = getVehiclesForService(vehicles, serviceSlug);
  const options: InquiryOption[] = matching.map((v) => {
    const hintParts = [
      v.categoryLabel,
      v.specs?.capacity,
      v.startingPrice && v.startingPrice !== "Quotation Only" && v.startingPrice !== "Custom Quote"
        ? hasDistinctForeignPrice(v)
          ? `Local: ${v.startingPrice} / Foreign: ${v.startingPriceForeign}`
          : v.startingPrice
        : "",
    ].filter(Boolean);

    return {
      value: v.name,
      label: v.name,
      hint: hintParts.join(" · ") || v.tagline || undefined,
      illustration: inferVehicleIllustration(v),
    };
  });

  options.push({
    value: "Help me choose",
    label: "Help me choose",
    hint: "We'll recommend the best match for your trip",
    illustration: "service",
  });

  return options;
}

export function getFlowStepIds(
  service?: ServiceIntent,
  vehicles: Vehicle[] = []
): StepId[] {
  if (!service) {
    // Initial preview flow before a service is selected (shows Step 1 of 6)
    return [
      "service",
      "customer-name",
      "customer-contact",
      "customer-notes",
      "review",
    ];
  }

  const hasVehicles = getVehiclesForService(vehicles, service).length > 0;
  const vehicleStep: StepId[] = hasVehicles ? ["service-vehicle"] : [];

  switch (service) {
    case "tourism":
      return [
        "service",
        ...vehicleStep,
        "tourism-destination",
        "tourism-passengers",
        "tourism-dates",
        "tourism-experience",
        "customer-name",
        "customer-contact",
        "customer-notes",
        "review",
      ];
    case "rent-a-car":
      return [
        "service",
        ...vehicleStep,
        "rental-mode",
        "rental-duration",
        "rental-dates",
        "rental-pickup",
        "customer-name",
        "customer-contact",
        "customer-notes",
        "review",
      ];
    case "wedding-and-events":
      return [
        "service",
        ...vehicleStep,
        "event-type",
        "event-date",
        "event-location",
        "customer-name",
        "customer-contact",
        "customer-notes",
        "review",
      ];
    case "general":
      return [
        "service",
        "general-topic",
        "customer-name",
        "customer-contact",
        "customer-notes",
        "review",
      ];
    default:
      // Dynamic flow for any custom service added in Admin Panel -> Services
      return [
        "service",
        ...vehicleStep,
        "custom-dates",
        "custom-location",
        "customer-name",
        "customer-contact",
        "customer-notes",
        "review",
      ];
  }
}

export function clearServiceBranchAnswers(
  prev: InquiryAnswers,
  nextService: ServiceIntent
): InquiryAnswers {
  if (prev.service === nextService) return prev;
  return {
    service: nextService,
    customerName: prev.customerName,
    contactMethod: prev.contactMethod,
    contactPhone: prev.contactPhone,
    contactEmail: prev.contactEmail,
    notes: prev.notes,
  };
}

export function buildStepRegistry(
  vehicles: Vehicle[],
  services: ServiceContent[] = [],
  selectedService?: ServiceIntent
): Record<StepId, InquiryStepConfig> {
  const serviceOptions: InquiryOption[] = [
    ...(services.length > 0
      ? services.map((s) => ({
          value: s.slug,
          label: s.title,
          hint: s.badge || s.summary || undefined,
        }))
      : [
          { value: "rent-a-car", label: "Rent a Car", hint: "Flexible self-drive or chauffeur hire" },
          { value: "tourism", label: "Tourism Transport", hint: "Island tours, day trips & airport transfers" },
          { value: "wedding-and-events", label: "Wedding & Events", hint: "Bridal cars & executive event transport" },
        ]),
    {
      value: "general",
      label: "General inquiry",
      hint: "Pricing, availability or custom questions",
    },
  ];

  const matchingVehicles = getVehiclesForService(vehicles, selectedService);
  const vehicleOptions = buildServiceVehicleOptions(vehicles, selectedService);
  const selectedServiceObj = services.find((s) => s.slug === selectedService);
  const serviceLabel = getServiceDisplayLabel(selectedService, services);

  const weddingService = services.find((s) => s.slug === "wedding-and-events");
  const eventTypeOptions: InquiryOption[] =
    weddingService?.sections && weddingService.sections.length > 0
      ? [
          ...weddingService.sections.map((sec) => ({
            value: sec.title,
            label: sec.title,
            hint: sec.description || undefined,
          })),
          { value: "Other occasion", label: "Other occasion" },
        ]
      : [
          { value: "Wedding", label: "Wedding" },
          { value: "Engagement", label: "Engagement" },
          { value: "Corporate event", label: "Corporate event" },
          { value: "Private celebration", label: "Private celebration" },
          { value: "Other occasion", label: "Other occasion" },
        ];

  const getSelectedVehicleIllustration = (answers: InquiryAnswers): IllustrationKey => {
    if (answers.selectedVehicle) {
      const matched = matchingVehicles.find((v) => v.name === answers.selectedVehicle);
      if (matched) return inferVehicleIllustration(matched);
    }
    if (matchingVehicles[0]) return inferVehicleIllustration(matchingVehicles[0]);
    return selectedService === "wedding-and-events" ? "wedding" : "vehicle-compact";
  };

  return {
    service: {
      id: "service",
      question: "How can we help you?",
      helper: "Choose a service type and we'll tailor the next few questions.",
      answerKey: "service",
      kind: "choice",
      reviewLabel: "Service",
      options: serviceOptions,
      illustration: () => "service",
      getSummaryValue: (a) =>
        a.service ? getServiceDisplayLabel(a.service, services) : undefined,
    },
    "service-vehicle": {
      id: "service-vehicle",
      question: "Which vehicle model would you prefer?",
      helper: selectedServiceObj
        ? `Showing available vehicle models for ${selectedServiceObj.title}.`
        : `Showing available vehicle models for ${serviceLabel}.`,
      answerKey: "selectedVehicle",
      kind: "choice",
      reviewLabel: "Vehicle model",
      options: vehicleOptions,
      illustration: getSelectedVehicleIllustration,
      getSummaryValue: (a) => a.selectedVehicle,
    },
    "tourism-destination": {
      id: "tourism-destination",
      question: "Where would you like to explore?",
      helper: "Pick the region that excites you most — or leave it open.",
      answerKey: "tourismDestination",
      kind: "choice",
      reviewLabel: "Destination",
      options: [
        { value: "Cultural destinations", label: "Cultural destinations" },
        { value: "Beaches & coastal areas", label: "Beaches & coastal areas" },
        { value: "Mountains & tea country", label: "Mountains & tea country" },
        { value: "Wildlife & nature", label: "Wildlife & nature" },
        { value: "Islandwide tour", label: "Islandwide tour" },
        { value: "Not sure yet", label: "Not sure yet" },
      ],
      illustration: () => "destination",
      getSummaryValue: (a) => a.tourismDestination,
    },
    "tourism-passengers": {
      id: "tourism-passengers",
      question: "How many people are travelling?",
      helper: "This helps us match seating and luggage space comfortably.",
      answerKey: "tourismPassengers",
      kind: "choice",
      reviewLabel: "Travellers",
      options: [
        { value: "Just me", label: "Just me" },
        { value: "2 people", label: "2 people" },
        { value: "3–5 people", label: "3–5 people" },
        { value: "6–10 people", label: "6–10 people" },
        { value: "More than 10", label: "More than 10" },
      ],
      illustration: () => "passengers",
      getSummaryValue: (a) => a.tourismPassengers,
    },
    "tourism-dates": {
      id: "tourism-dates",
      question: "When are you planning to travel?",
      helper: "An approximate window is completely fine.",
      answerKey: "tourismDateMode",
      customAnswerKey: "tourismExactDate",
      customTriggerValue: "Choose a date",
      kind: "date-choice",
      reviewLabel: "Travel dates",
      options: [
        { value: "Within a week", label: "Within a week" },
        { value: "This month", label: "This month" },
        { value: "Next month", label: "Next month" },
        { value: "Choose a date", label: "Choose a date" },
        { value: "Flexible dates", label: "Flexible dates" },
      ],
      illustration: () => "dates",
      getSummaryValue: (a) => summarizeDate(a.tourismDateMode, a.tourismExactDate),
    },
    "tourism-experience": {
      id: "tourism-experience",
      question: "What kind of experience are you looking for?",
      helper: "We'll shape pacing, stops, and recommendations around your style.",
      answerKey: "tourismExperience",
      kind: "choice",
      reviewLabel: "Experience",
      options: [
        { value: "Relaxation", label: "Relaxation" },
        { value: "Adventure", label: "Adventure" },
        { value: "Culture & heritage", label: "Culture & heritage" },
        { value: "Family holiday", label: "Family holiday" },
        { value: "Customized experience", label: "Customized experience" },
      ],
      illustration: () => "destination",
      getSummaryValue: (a) => a.tourismExperience,
    },
    "rental-mode": {
      id: "rental-mode",
      question: "How would you like to travel?",
      helper: "Choose self-drive freedom or let a dedicated driver handle the road.",
      answerKey: "rentalTravelMode",
      kind: "choice",
      reviewLabel: "Travel option",
      options: [
        { value: "Self-drive", label: "Self-drive" },
        { value: "With a chauffeur", label: "With a chauffeur" },
        { value: "Airport transfer", label: "Airport transfer" },
      ],
      illustration: getSelectedVehicleIllustration,
      getSummaryValue: (a) => a.rentalTravelMode,
    },
    "rental-duration": {
      id: "rental-duration",
      question: "How long do you need the vehicle?",
      helper: "You can always adjust your duration when confirming.",
      answerKey: "rentalDuration",
      kind: "choice",
      reviewLabel: "Duration",
      options: [
        { value: "One day", label: "One day" },
        { value: "2–3 days", label: "2–3 days" },
        { value: "One week", label: "One week" },
        { value: "More than a week", label: "More than a week" },
        { value: "Not decided yet", label: "Not decided yet" },
      ],
      illustration: () => "dates",
      getSummaryValue: (a) => a.rentalDuration,
    },
    "rental-dates": {
      id: "rental-dates",
      question: "When do you need the vehicle?",
      helper: "Pick a quick window or select your preferred start date.",
      answerKey: "rentalDateMode",
      customAnswerKey: "rentalExactDate",
      customTriggerValue: "Choose a date",
      kind: "date-choice",
      reviewLabel: "Start date",
      options: [
        { value: "Within a week", label: "Within a week" },
        { value: "This month", label: "This month" },
        { value: "Next month", label: "Next month" },
        { value: "Choose a date", label: "Choose a date" },
        { value: "Flexible dates", label: "Flexible dates" },
      ],
      illustration: () => "dates",
      getSummaryValue: (a) => summarizeDate(a.rentalDateMode, a.rentalExactDate),
    },
    "rental-pickup": {
      id: "rental-pickup",
      question: "Where should we arrange your pickup?",
      helper: "Choose one of our regular hubs or tell us another location.",
      answerKey: "rentalPickup",
      customAnswerKey: "rentalPickupOther",
      customTriggerValue: "Another location",
      customPlaceholder: "Enter city, hotel, or pickup area",
      kind: "location-choice",
      reviewLabel: "Pickup location",
      options: [
        { value: "Colombo", label: "Colombo" },
        { value: "Airport", label: "Airport (CMB)" },
        { value: "Ambalangoda", label: "Ambalangoda" },
        { value: "Another location", label: "Another location" },
      ],
      illustration: () => "location",
      getSummaryValue: (a) => summarizeLocation(a.rentalPickup, a.rentalPickupOther),
    },
    "event-type": {
      id: "event-type",
      question: "What are you celebrating?",
      helper: "Every occasion gets tailored timing and presentation.",
      answerKey: "eventType",
      kind: "choice",
      reviewLabel: "Occasion",
      options: eventTypeOptions,
      illustration: () => "wedding",
      getSummaryValue: (a) => a.eventType,
    },
    "event-date": {
      id: "event-date",
      question: "When is your event?",
      helper: "Choose your event date so we can check fleet availability.",
      answerKey: "eventDateMode",
      customAnswerKey: "eventExactDate",
      kind: "date-only",
      reviewLabel: "Event date",
      illustration: () => "dates",
      getSummaryValue: (a) =>
        a.eventDateMode === "Not sure yet"
          ? "Not sure yet"
          : formatReadableDate(a.eventExactDate) || undefined,
    },
    "event-location": {
      id: "event-location",
      question: "Where will your event take place?",
      helper: "Select a suggested area or enter your venue.",
      answerKey: "eventLocation",
      customAnswerKey: "eventLocationOther",
      customTriggerValue: "Another location",
      customPlaceholder: "Enter hotel, venue, or city",
      kind: "location-choice",
      reviewLabel: "Event location",
      options: [
        { value: "Colombo", label: "Colombo" },
        { value: "Galle", label: "Galle" },
        { value: "Ambalangoda", label: "Ambalangoda" },
        { value: "Kandy", label: "Kandy" },
        { value: "Another location", label: "Another location" },
      ],
      illustration: () => "location",
      getSummaryValue: (a) => summarizeLocation(a.eventLocation, a.eventLocationOther),
    },
    "custom-dates": {
      id: "custom-dates",
      question: `When do you need ${serviceLabel}?`,
      helper: "Pick a quick window or select your preferred date.",
      answerKey: "customDateMode",
      customAnswerKey: "customExactDate",
      customTriggerValue: "Choose a date",
      kind: "date-choice",
      reviewLabel: "Preferred date",
      options: [
        { value: "Within a week", label: "Within a week" },
        { value: "This month", label: "This month" },
        { value: "Next month", label: "Next month" },
        { value: "Choose a date", label: "Choose a date" },
        { value: "Flexible dates", label: "Flexible dates" },
      ],
      illustration: () => "dates",
      getSummaryValue: (a) => summarizeDate(a.customDateMode, a.customExactDate),
    },
    "custom-location": {
      id: "custom-location",
      question: "Where should we arrange pickup or service?",
      helper: "Choose one of our regular hubs or tell us another location.",
      answerKey: "customLocation",
      customAnswerKey: "customLocationOther",
      customTriggerValue: "Another location",
      customPlaceholder: "Enter city, hotel, or pickup area",
      kind: "location-choice",
      reviewLabel: "Location",
      options: [
        { value: "Colombo", label: "Colombo" },
        { value: "Airport (CMB)", label: "Airport (CMB)" },
        { value: "Galle", label: "Galle" },
        { value: "Ambalangoda", label: "Ambalangoda" },
        { value: "Another location", label: "Another location" },
      ],
      illustration: () => "location",
      getSummaryValue: (a) => summarizeLocation(a.customLocation, a.customLocationOther),
    },
    "general-topic": {
      id: "general-topic",
      question: "What would you like to know?",
      helper: "Pick a topic and add a quick detail if helpful.",
      answerKey: "generalTopic",
      customAnswerKey: "generalDetails",
      customTriggerValue: "Something else",
      customPlaceholder: "Briefly tell us what we can help with...",
      kind: "topic-choice",
      reviewLabel: "Topic",
      options: [
        { value: "Pricing", label: "Pricing" },
        { value: "Availability", label: "Availability" },
        { value: "Booking information", label: "Booking information" },
        { value: "Custom arrangements", label: "Custom arrangements" },
        { value: "Something else", label: "Something else" },
      ],
      illustration: () => "service",
      getSummaryValue: (a) => {
        if (!a.generalTopic) return undefined;
        if (a.generalTopic === "Something else" && a.generalDetails?.trim()) {
          return `${a.generalTopic} — ${a.generalDetails.trim()}`;
        }
        return a.generalTopic;
      },
    },
    "customer-name": {
      id: "customer-name",
      question: "What should we call you?",
      helper: "We'll use this when preparing your reply.",
      answerKey: "customerName",
      kind: "text",
      placeholder: "Your full name",
      reviewLabel: "Name",
      illustration: () => "name",
      getSummaryValue: (a) => a.customerName?.trim() || undefined,
    },
    "customer-contact": {
      id: "customer-contact",
      question: "How would you prefer us to contact you?",
      helper: "Choose just one method — whichever is easiest for you.",
      answerKey: "contactMethod",
      kind: "contact",
      reviewLabel: "Contact",
      options: [
        { value: "WhatsApp", label: "WhatsApp" },
        { value: "Phone call", label: "Phone call" },
        { value: "Email", label: "Email" },
      ],
      illustration: () => "contact",
      getSummaryValue: (a) => {
        if (!a.contactMethod) return undefined;
        const val =
          a.contactMethod === "Email" ? a.contactEmail?.trim() : a.contactPhone?.trim();
        return val ? `${a.contactMethod} / ${val}` : a.contactMethod;
      },
    },
    "customer-notes": {
      id: "customer-notes",
      question: "Anything else we should know?",
      helper: "Optional — share flight times, special stops, or simply skip ahead.",
      answerKey: "notes",
      kind: "notes",
      placeholder: "A quick note (optional)",
      reviewLabel: "Notes",
      illustration: () => "review",
      getSummaryValue: (a) => a.notes?.trim() || undefined,
    },
    review: {
      id: "review",
      question: "Review your inquiry",
      helper: "Make sure everything looks right before sending it to our team.",
      kind: "review",
      illustration: () => "review",
    },
  };
}

export function buildFormattedInquiryMessage(
  answers: InquiryAnswers,
  registry: Record<StepId, InquiryStepConfig>,
  vehicles: Vehicle[] = []
): string {
  const stepIds = getFlowStepIds(answers.service, vehicles);
  const lines: string[] = [];

  for (const id of stepIds) {
    if (id === "review") continue;
    const step = registry[id];
    const value = step.getSummaryValue?.(answers);
    if (value && step.reviewLabel) {
      lines.push(`${step.reviewLabel}: ${value}`);
    }
  }

  return lines.join("\n");
}
