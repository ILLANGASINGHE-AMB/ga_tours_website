import type { ServiceInfoSection } from "@/types/cms";

export const DEFAULT_RENT_A_CAR_SECTIONS: ServiceInfoSection[] = [
  {
    id: "rent-sec-1",
    title: "COMFORT FOR EVERY JOURNEY",
    description:
      "Every rental vehicle in our fleet is thoroughly inspected, mechanically serviced, and freshly detailed before handover—offering a quiet cabin, cold air conditioning, and easy city maneuvering.",
    image: "/images/suzuki-wagon-r-01.jpg",
    points: [
      "Automatic transmission & cold climate-control AC",
      "Fuel-efficient hybrid powertrain for daily commutes",
      "Sanitized interior with Bluetooth audio & reverse camera",
    ],
  },
  {
    id: "rent-sec-2",
    title: "FREEDOM TO EXPLORE",
    description:
      "Move on your own schedule across Ambalangoda, Colombo, Galle, and coastal routes without waiting on fixed transport windows. Ideal for business visits, errands, and relaxed weekend escapes.",
    image: "/images/suzuki-wagon-r-02.jpg",
    points: [
      "Flexible daily, multi-day, and weekly rental durations",
      "Spacious folding rear seats for luggage & errands",
      "Direct local support from our Ambalangoda & Colombo team",
    ],
  },
  {
    id: "rent-sec-3",
    title: "SIMPLE RENTAL PROCESS",
    description:
      "Estimate your trip below, submit your reservation request, and confirm handover directly via WhatsApp with clear, upfront terms.",
    image: "/images/hero-sri-lanka.jpg",
    points: [
      "Fast eligibility check & straightforward handover",
      "Instant booking reference & clear cost estimate",
      "Transparent quotation confirmed before collection",
    ],
  },
];

export const DEFAULT_WEDDING_SECTIONS: ServiceInfoSection[] = [
  {
    id: "evt-sec-1",
    title: "Wedding Car Hire",
    description: "A memorable arrival for your most important day.",
    image: "/images/mercedes-benz-sedan.jpg",
  },
  {
    id: "evt-sec-2",
    title: "Bridal Transport",
    description: "Comfortable and elegant transportation for the bride.",
    image: "/images/toyota-prado.jpg",
  },
  {
    id: "evt-sec-3",
    title: "Photography Transport",
    description: "Beautiful vehicles for wedding and engagement photoshoots.",
    image: "/images/mercedes-benz-sedan.jpg",
  },
  {
    id: "evt-sec-4",
    title: "Corporate Events",
    description: "Professional transportation for business occasions.",
    image: "/images/toyota-prado.jpg",
  },
  {
    id: "evt-sec-5",
    title: "VIP Transport",
    description: "Discreet and comfortable executive travel.",
    image: "/images/mercedes-benz-sedan.jpg",
  },
  {
    id: "evt-sec-6",
    title: "Special Occasions",
    description: "Luxury transportation for celebrations and anniversaries.",
    image: "/images/toyota-prado.jpg",
  },
];

export const DEFAULT_SERVICE_SECTIONS: Record<string, ServiceInfoSection[]> = {
  "rent-a-car": DEFAULT_RENT_A_CAR_SECTIONS,
  "wedding-and-events": DEFAULT_WEDDING_SECTIONS,
};

export function resolveServiceSections(
  slug: string,
  sections?: ServiceInfoSection[],
): ServiceInfoSection[] {
  if (Array.isArray(sections) && sections.length > 0) return sections;
  return DEFAULT_SERVICE_SECTIONS[slug] ?? [];
}
