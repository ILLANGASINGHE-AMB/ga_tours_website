import { z } from "zod";
import { DEFAULT_DESTINATIONS } from "@/lib/destinations";
import { GALLERY_COLLECTIONS } from "@/lib/galleryCollections";
import { assetPath } from "@/lib/siteConfig";
import type {
  FreightContent,
  ServiceContent,
  SiteContent,
  SiteContentState,
  SiteSettings,
  WhyContent,
} from "@/types/cms";

export const DEFAULT_FREIGHT: FreightContent = {
  eyebrow: "The GA Tours Experience",
  headlineLines: ["Every", "journey", "tells a", "story."],
  features: [
    {
      titleLines: ["Discover", "the unseen"],
      descLines: ["Go beyond the familiar and uncover", "the hidden beauty of Sri Lanka."],
    },
    {
      titleLines: ["Journey", "your way"],
      descLines: ["Travel at your own pace, with experiences", "shaped around your interests."],
    },
    {
      titleLines: ["Live", "the island"],
      descLines: ["Immerse yourself in authentic culture,", "timeless traditions and breathtaking", "landscapes."],
    },
    {
      titleLines: ["Every detail", "matters"],
      descLines: ["From your first arrival to your final", "destination, enjoy a thoughtfully", "planned journey."],
    },
    {
      titleLines: ["Beyond the", "destination"],
      descLines: ["Because the greatest journeys are not", "just about places, but how they make", "you feel."],
    },
  ],
  servicesHeading: "Your plans.",
  servicesHeadingDim: "Our services.",
  servicesParagraph:
    "Choose the service that suits your needs. From exploring Sri Lanka and renting a vehicle to celebrating special occasions, we're here for every journey.",
  serviceRows: [
    {
      title: "TOURISM",
      subtitle: "Explore Sri Lanka",
      description:
        "Discover breathtaking landscapes, rich cultural heritage and unforgettable adventures. Experience the island through journeys designed around you.",
      cta: "Explore Tours",
      href: "/tourism",
    },
    {
      title: "RENT A CAR",
      subtitle: "Freedom to Explore",
      description:
        "From everyday journeys to extraordinary road trips, find the right vehicle for your needs. Travel comfortably, conveniently and at your own pace.",
      cta: "Browse Vehicles",
      href: "/rent-a-car",
    },
    {
      title: "WEDDINGS & EVENTS",
      subtitle: "Make Every Moment Special",
      description:
        "From intimate weddings to grand celebrations, bring your vision to life with thoughtful planning, elegant details and memorable experiences.",
      cta: "Explore Weddings & Events",
      href: "/wedding-and-events",
    },
  ],
};

export const DEFAULT_MARQUEE: string[] = [
  "Rent a Car",
  "Airport Transfers",
  "Private Island Tours",
  "Wedding Car Hire",
  "VIP Chauffeur",
  "Suzuki Wagon R",
  "Toyota HiAce",
  "Toyota Aqua",
  "Mercedes-Benz C200",
  "Toyota Prado LC150",
];

export const DEFAULT_WHY: WhyContent = {
  headingAccent: "WHY",
  heading: "GA TOURS?",
  items: [
    { title: "Exceptional Fleet", description: "Clean, comfortable and carefully maintained vehicles." },
    { title: "Reliable & Punctual", description: "Professional service that respects your time." },
    { title: "Flexible Arrangements", description: "Travel arrangements designed around your plans." },
    { title: "Transparent Pricing", description: "Clear quotations before your journey begins." },
    { title: "Premium Comfort", description: "Enjoy every moment of your journey." },
    { title: "Privacy & Security", description: "Responsible handling of your personal information." },
  ],
};

export function createDefaultSiteContent(
  services: ServiceContent[],
  settings: Pick<SiteSettings, "aboutHeadline" | "aboutStory" | "aboutStats">
): SiteContent {
  return {
    home: {
      exploreHeading: "Explore Sri Lanka",
      exploreViewAllLabel: "View All",
      momentsHeading: "Moments in motion.",
      momentsSubheading: "Explore our journeys, vehicles and celebrations.",
      aboutEyebrow: "About GA Tours",
      aboutLine1: "We know",
      aboutLine2: "the way.",
      aboutStatement: "More than getting you there.",
      aboutSupporting:
        "From discovering Sri Lanka to everyday travel and life's special occasions, we make every journey feel personal.",
      aboutLinkLabel: "Our Story",
      aboutImage: "/images/tourism-highlands.jpg",
      aboutImageAlt:
        "Lush emerald tea plantations stretching across the misty Sri Lankan highlands",
    },
    services: structuredClone(services),
    destinations: structuredClone(DEFAULT_DESTINATIONS),
    moments: structuredClone(GALLERY_COLLECTIONS) as unknown as SiteContent["moments"],
    freight: structuredClone(DEFAULT_FREIGHT),
    marquee: [...DEFAULT_MARQUEE],
    why: structuredClone(DEFAULT_WHY),
    aboutPage: {
      eyebrow: "Our Story",
      headline: settings.aboutHeadline,
      story: settings.aboutStory,
      stats: structuredClone(settings.aboutStats),
      coverageTitle: "Service Coverage",
      ctaLabel: "Explore Our Fleet",
      photoBack: "/images/hero-sri-lanka.jpg",
      photoBackAlt: "GA Tours white vehicle fleet",
      photoFront: "/images/tourism-highlands.jpg",
      photoFrontAlt: "Scenic Sri Lanka tourism landscape",
    },
  };
}

export function createDefaultSiteContentState(
  services: ServiceContent[],
  settings: Pick<SiteSettings, "aboutHeadline" | "aboutStory" | "aboutStats">
): SiteContentState {
  return {
    published: createDefaultSiteContent(services, settings),
    draft: null,
    previous: null,
    publishedAt: new Date().toISOString(),
  };
}

const t = (max: number) => z.string().trim().max(max);
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60);
const category = z.enum(["Vehicles", "Tourism", "Weddings", "Events", "Company"]);
const list = (max: number, n: number) => z.array(t(max).min(1)).max(n);

export const siteContentSchema = z.object({
  home: z.object({
    exploreHeading: t(60).min(1),
    exploreViewAllLabel: t(30),
    momentsHeading: t(80).min(1),
    momentsSubheading: t(160),
    aboutEyebrow: t(40),
    aboutLine1: t(30).min(1),
    aboutLine2: t(30),
    aboutStatement: t(100),
    aboutSupporting: t(400),
    aboutLinkLabel: t(30),
    aboutImage: assetPath,
    aboutImageAlt: t(200),
  }),
  services: z
    .array(
      z.object({
        slug: z.enum(["rent-a-car", "tourism", "wedding-and-events"]),
        title: t(80).min(1),
        shortTitle: t(40),
        badge: t(40),
        summary: t(300),
        description: t(2000),
        image: assetPath,
        highlights: list(120, 12),
        useCases: list(120, 12),
        requirements: list(160, 12).optional(),
        whatsappNumber: t(30),
        ctaLabel: t(40),
        href: z.string().startsWith("/").max(100),
      })
    )
    .min(1)
    .max(3)
    .refine((v) => new Set(v.map((x) => x.slug)).size === v.length, "Duplicate service."),
  destinations: z
    .array(
      z.object({
        slug,
        name: t(60).min(1),
        area: t(60),
        description: t(1200),
        highlights: list(60, 8),
        nearby: list(60, 8),
        image: assetPath,
      })
    )
    .min(1)
    .max(30)
    .refine((v) => new Set(v.map((x) => x.slug)).size === v.length, "Duplicate destination."),
  moments: z
    .array(
      z.object({
        slug,
        title: t(60).min(1),
        subtitle: t(200),
        coverImage: assetPath,
        coverAlt: t(200),
        categories: z.array(category).max(5),
        curatedPhotos: z
          .array(
            z.object({
              id: t(60).min(1),
              title: t(80),
              caption: t(240),
              image: assetPath,
              alt: t(200),
              category,
            })
          )
          .max(30),
      })
    )
    // The home carousel shows five collections at a time, so it needs at least five.
    .min(5)
    .max(8)
    .refine((v) => new Set(v.map((x) => x.slug)).size === v.length, "Duplicate collection."),
  marquee: list(40, 20).min(3),
  why: z.object({
    headingAccent: t(30),
    heading: t(40).min(1),
    // 3 + 3 grid in the page design
    items: z.array(z.object({ title: t(40).min(1), description: t(120) })).length(6),
  }),
  freight: z.object({
    eyebrow: t(60),
    headlineLines: list(30, 6),
    // The five blocks are timed and positioned by the page design, so the count is fixed.
    features: z
      .array(z.object({ titleLines: list(40, 3), descLines: list(60, 4) }))
      .length(5),
    servicesHeading: t(60),
    servicesHeadingDim: t(60),
    servicesParagraph: t(400),
    serviceRows: z
      .array(
        z.object({
          title: t(40).min(1),
          subtitle: t(60),
          description: t(300),
          cta: t(40),
          href: z.string().startsWith("/").max(100),
        })
      )
      .length(3),
  }),
  aboutPage: z.object({
    eyebrow: t(40),
    headline: t(200).min(1),
    story: t(6000),
    stats: z.array(z.object({ label: t(40), value: t(40) })).max(6),
    coverageTitle: t(60),
    ctaLabel: t(40),
    photoBack: assetPath,
    photoBackAlt: t(200),
    photoFront: assetPath,
    photoFrontAlt: t(200),
  }),
});
