import type { Vehicle } from "@/types/cms";

export type ServiceIntent =
  | "tourism"
  | "rent-a-car"
  | "wedding-and-events"
  | "general";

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
  // Tourism
  tourismDestination?: string;
  tourismPassengers?: string;
  tourismDateMode?: string;
  tourismExactDate?: string;
  tourismExperience?: string;
  // Rent a car
  rentalVehicleType?: string;
  rentalTravelMode?: string;
  rentalDuration?: string;
  rentalDateMode?: string;
  rentalExactDate?: string;
  rentalPickup?: string;
  rentalPickupOther?: string;
  // Weddings & Events
  eventType?: string;
  eventService?: string;
  eventDateMode?: string;
  eventExactDate?: string;
  eventLocation?: string;
  eventLocationOther?: string;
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
  | "tourism-destination"
  | "tourism-passengers"
  | "tourism-dates"
  | "tourism-experience"
  | "rental-vehicle"
  | "rental-mode"
  | "rental-duration"
  | "rental-dates"
  | "rental-pickup"
  | "event-type"
  | "event-service"
  | "event-date"
  | "event-location"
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

export const SERVICE_LABELS: Record<ServiceIntent, string> = {
  tourism: "Tourism & Island Tours",
  "rent-a-car": "Rent a Vehicle",
  "wedding-and-events": "Weddings & Events",
  general: "General Inquiry",
};

const VEHICLE_ILLUSTRATION_MAP: Record<string, IllustrationKey> = {
  "Compact car": "vehicle-compact",
  Sedan: "vehicle-sedan",
  SUV: "vehicle-suv",
  Van: "service",
  "Luxury vehicle": "vehicle-luxury",
  "Help me choose": "service",
};

function getVehicleIllustration(answers: InquiryAnswers): IllustrationKey {
  if (answers.rentalVehicleType && VEHICLE_ILLUSTRATION_MAP[answers.rentalVehicleType]) {
    return VEHICLE_ILLUSTRATION_MAP[answers.rentalVehicleType];
  }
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
 * Derive available vehicle categories strictly from the active GA Tours fleet.
 */
export function buildAvailableVehicleOptions(vehicles: Vehicle[]): InquiryOption[] {
  const hasCompact = vehicles.some((v) =>
    /hatchback|wagon\s*r|aqua/i.test(`${v.categoryLabel} ${v.name}`)
  );
  const hasSedan = vehicles.some((v) =>
    /sedan|mercedes/i.test(`${v.categoryLabel} ${v.name}`)
  );
  const hasSuv = vehicles.some((v) =>
    /suv|prado/i.test(`${v.categoryLabel} ${v.name}`)
  );
  const hasVan = vehicles.some((v) =>
    /van|hiace/i.test(`${v.categoryLabel} ${v.name}`)
  );
  const hasLuxury = vehicles.some(
    (v) =>
      v.service === "wedding-and-events" ||
      /luxury|executive|prestige/i.test(v.categoryLabel)
  );

  const compactNames = vehicles
    .filter((v) => /hatchback|wagon\s*r|aqua/i.test(`${v.categoryLabel} ${v.name}`))
    .map((v) => v.shortName)
    .filter((name, i, arr) => arr.indexOf(name) === i)
    .slice(0, 3)
    .join(", ");

  const options: InquiryOption[] = [];

  if (hasCompact) {
    options.push({
      value: "Compact car",
      label: "Compact car",
      hint: compactNames || "Economical city & daily travel",
      illustration: "vehicle-compact",
    });
  }
  if (hasSedan) {
    options.push({
      value: "Sedan",
      label: "Sedan",
      hint: "Mercedes-Benz Sedan",
      illustration: "vehicle-sedan",
    });
  }
  if (hasSuv) {
    options.push({
      value: "SUV",
      label: "SUV",
      hint: "Toyota Prado",
      illustration: "vehicle-suv",
    });
  }
  if (hasVan) {
    options.push({
      value: "Van",
      label: "Van",
      hint: "Toyota HiAce / 9–10 passengers",
      illustration: "service",
    });
  }
  if (hasLuxury) {
    options.push({
      value: "Luxury vehicle",
      label: "Luxury vehicle",
      hint: "Executive chauffeur-driven fleet",
      illustration: "vehicle-luxury",
    });
  }

  options.push({
    value: "Help me choose",
    label: "Help me choose",
    hint: "We'll recommend the best match for your trip",
    illustration: "service",
  });

  return options;
}

export function getFlowStepIds(service?: ServiceIntent): StepId[] {
  switch (service) {
    case "tourism":
      return [
        "service",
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
        "rental-vehicle",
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
        "event-type",
        "event-service",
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
      // Initial preview flow before a service is selected (shows Step 1 of 6)
      return [
        "service",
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

export function buildStepRegistry(vehicles: Vehicle[]): Record<StepId, InquiryStepConfig> {
  const vehicleOptions = buildAvailableVehicleOptions(vehicles);

  return {
    service: {
      id: "service",
      question: "How can we help you?",
      helper: "Choose a starting point and we'll tailor the next few questions.",
      answerKey: "service",
      kind: "choice",
      reviewLabel: "Service",
      options: [
        { value: "tourism", label: "Plan a tour", hint: "Island tours, day trips & airport transfers" },
        { value: "rent-a-car", label: "Rent a vehicle", hint: "Flexible self-drive or chauffeur hire" },
        { value: "wedding-and-events", label: "Weddings & events", hint: "Bridal cars & executive event transport" },
        { value: "general", label: "General inquiry", hint: "Pricing, availability or custom questions" },
      ],
      illustration: () => "service",
      getSummaryValue: (a) => (a.service ? SERVICE_LABELS[a.service] : undefined),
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
    "rental-vehicle": {
      id: "rental-vehicle",
      question: "What type of vehicle do you need?",
      helper: "Showing categories currently available in our GA Tours fleet.",
      answerKey: "rentalVehicleType",
      kind: "choice",
      reviewLabel: "Vehicle type",
      options: vehicleOptions,
      illustration: getVehicleIllustration,
      getSummaryValue: (a) => a.rentalVehicleType,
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
      illustration: getVehicleIllustration,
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
      options: [
        { value: "Wedding", label: "Wedding" },
        { value: "Engagement", label: "Engagement" },
        { value: "Corporate event", label: "Corporate event" },
        { value: "Private celebration", label: "Private celebration" },
        { value: "Other occasion", label: "Other occasion" },
      ],
      illustration: () => "wedding",
      getSummaryValue: (a) => a.eventType,
    },
    "event-service": {
      id: "event-service",
      question: "What service do you need?",
      helper: "Tell us what kind of transport will support your day.",
      answerKey: "eventService",
      kind: "choice",
      reviewLabel: "Event service",
      options: [
        { value: "Bridal vehicle", label: "Bridal vehicle" },
        { value: "Guest transportation", label: "Guest transportation" },
        { value: "Luxury vehicle hire", label: "Luxury vehicle hire" },
        { value: "Multiple vehicles", label: "Multiple vehicles" },
        { value: "Help me choose", label: "Help me choose" },
      ],
      illustration: () => "wedding",
      getSummaryValue: (a) => a.eventService,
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
  registry: Record<StepId, InquiryStepConfig>
): string {
  const stepIds = getFlowStepIds(answers.service);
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
