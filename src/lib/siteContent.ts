import { z } from "zod";
import { DEFAULT_DESTINATIONS } from "@/lib/destinations";
import { GALLERY_COLLECTIONS } from "@/lib/galleryCollections";
import { assetPath } from "@/lib/siteConfig";
import { SITE_IMAGE_KEYS } from "@/lib/siteImages";
import type {
  FreightContent,
  HomeHeroContent,
  NavContent,
  ServiceContent,
  SiteContent,
  SiteContentState,
  SiteSettings,
  WhyContent,
} from "@/types/cms";

export const DEFAULT_NAV: NavContent = {
  main: [
    { label: "Home", href: "/", dropdown: false },
    { label: "Services", href: "/", dropdown: true },
    { label: "Our Fleet", href: "/our-fleet", dropdown: false },
    { label: "Destinations", href: "/destinations", dropdown: false },
    { label: "Gallery", href: "/gallery", dropdown: false },
    { label: "About", href: "/about", dropdown: false },
    { label: "Contact", href: "/contact", dropdown: false },
  ],
  menu: [
    { label: "Home", href: "/" },
    { label: "Rent a Car", href: "/rent-a-car" },
    { label: "Tourism", href: "/tourism" },
    { label: "Wedding & Events", href: "/wedding-and-events" },
    { label: "Our Fleet", href: "/our-fleet" },
    { label: "Destinations", href: "/destinations" },
    { label: "Gallery", href: "/gallery" },
    { label: "About", href: "/about" },
    { label: "Feedback", href: "/feedback" },
    { label: "Contact", href: "/contact" },
  ],
};

export const DEFAULT_HERO: HomeHeroContent = {
  slides: [
    { lines: ["OUR PREMIUM", "FLEET"], mobileTitle: "Our Premium Fleet", subtitle: "Every Journey Covered", description: "Experience comfort, style, and reliability across Sri Lanka with our complete fleet at GA Tours.", image: "/images/home-hero/full-fleet.webp", mobileImage: "/images/home-hero/mobile/full-fleet.webp", position: "62%" },
    { lines: ["DISCOVER", "SRI LANKA"], mobileTitle: "Discover Sri Lanka", subtitle: "Curated Island Tours", description: "Explore ancient landmarks, lush mountains, and unforgettable coastal destinations with GA Tours.", image: "/images/home-hero/tourism.webp", mobileImage: "/images/home-hero/mobile/tourism.webp", position: "60%" },
    { lines: ["WEDDINGS", "& EVENTS"], mobileTitle: "Weddings & Events", subtitle: "Arrive in Elegance", description: "Elevate your wedding or VIP occasion with our chauffeur-driven Mercedes-Benz and Land Cruiser Prado.", image: "/images/home-hero/weddings-events.webp", mobileImage: "/images/home-hero/mobile/weddings-events.webp", position: "60%" },
    { lines: ["PREMIUM", "CAR RENTALS"], mobileTitle: "Premium Car Rentals", subtitle: "Flexible Rent a Car", description: "Enjoy smooth, fuel-efficient city rides and island getaways with flexible daily or weekly rentals.", image: "/images/home-hero/rent-a-car.webp", mobileImage: "/images/home-hero/mobile/rent-a-car.webp", position: "60%" },
  ],
  stats: [
    { target: 5, decimals: 0, useGrouping: false, suffix: "+", caption: "Vehicles in Our Fleet" },
    { target: 4.9, decimals: 1, useGrouping: false, suffix: "/5", caption: "Customer Rating" },
    { target: 500, decimals: 0, useGrouping: false, suffix: "+", caption: "Happy Customers" },
    { target: 10, decimals: 0, useGrouping: false, suffix: "+", caption: "Years of Experience" },
  ],
  inquireLabel: "Inquire Now",
};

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
    "Choose the service that fits your trip across Sri Lanka — from affordable car rental and van hire to private tours, airport transfers, and luxury wedding & event transportation.",
  serviceRows: [
    {
      title: "TOURISM",
      subtitle: "Private Tours & Airport Transfers",
      description:
        "Customized Sri Lanka tour packages, CMB airport pickup and drop-off, hotel transfers, and comfortable tourist van rental with an experienced private driver.",
      cta: "Explore Tours",
      href: "/tourism",
    },
    {
      title: "RENT A CAR",
      subtitle: "Self-Drive & Chauffeur Hire",
      description:
        "Affordable daily, weekly, and monthly car rental Sri Lanka. Choose fuel-efficient Suzuki Wagon R, sedans, SUVs, and family vehicles ready for islandwide travel.",
      cta: "Browse Vehicles",
      href: "/rent-a-car",
    },
    {
      title: "WEDDINGS & EVENTS",
      subtitle: "Luxury Bridal & VIP Transport",
      description:
        "Wedding car hire Sri Lanka with chauffeur-driven Mercedes-Benz and Toyota Prado vehicles, bridal party transport, corporate event transportation, and VIP transfers.",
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
    hero: structuredClone(DEFAULT_HERO),
    nav: structuredClone(DEFAULT_NAV),
    images: {},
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
      photos: [
        { url: "/images/tourism-highlands.jpg", alt: "Scenic Sri Lanka tourism landscape" },
        { url: "/images/hero-sri-lanka.jpg", alt: "GA Tours white vehicle fleet" },
      ],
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
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80);
const category = z.enum(["Vehicles", "Tourism", "Weddings", "Events", "Company"]);
const list = (max: number, n: number) => z.array(t(max).min(1)).max(n);
const optionalAssetPath = z.union([z.literal(""), assetPath]);
const serviceSectionSchema = z.object({
  id: t(80).min(1),
  title: t(140).min(1),
  description: t(1200),
  image: optionalAssetPath.optional(),
  points: z.array(t(200)).max(12).optional(),
});

export const siteContentSchema = z.object({
  images: z
    .record(z.string().max(60), assetPath)
    .refine((r) => Object.keys(r).every((k) => SITE_IMAGE_KEYS.has(k)), "Unknown picture slot.")
    .optional(),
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
        slug,
        title: t(100).min(1),
        shortTitle: t(60),
        badge: t(60),
        summary: t(400),
        description: t(3000),
        image: optionalAssetPath,
        highlights: z.array(t(160)).max(20),
        useCases: z.array(t(160)).max(20),
        requirements: z.array(t(200)).max(20).optional(),
        sections: z.array(serviceSectionSchema).max(20).optional(),
        whatsappNumber: t(40),
        ctaLabel: t(60),
        href: z.string().startsWith("/").max(120),
      })
    )
    .max(24)
    .refine((v) => new Set(v.map((x) => x.slug)).size === v.length, "Duplicate service."),
  destinations: z
    .array(
      z.object({
        slug,
        name: t(80).min(1),
        area: t(80),
        description: t(2000),
        highlights: z.array(t(120)).max(20),
        nearby: z.array(t(120)).max(20),
        image: optionalAssetPath,
        heroImage: optionalAssetPath.optional(),
        galleryImages: z.array(assetPath).max(12).optional(),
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
    // Fewer than five collections show as a simple grid instead of the carousel.
    .min(1)
    .max(12)
    .refine((v) => new Set(v.map((x) => x.slug)).size === v.length, "Duplicate collection."),
  nav: z.object({
    main: z
      .array(
        z.object({
          label: t(30).min(1),
          href: z.string().regex(/^(\/|https:\/\/)/).max(200),
          dropdown: z.boolean(),
        })
      )
      .min(2)
      .max(8)
      .refine((v) => v.filter((x) => x.dropdown).length <= 1, "Only one dropdown is allowed."),
    menu: z
      .array(z.object({ label: t(30).min(1), href: z.string().regex(/^(\/|https:\/\/)/).max(200) }))
      .max(14),
  }),
  hero: z.object({
    slides: z
      .array(
        z.object({
          lines: list(30, 3).min(1),
          mobileTitle: t(60),
          subtitle: t(60),
          description: t(300),
          image: assetPath,
          mobileImage: assetPath,
          position: z.string().regex(/^\d{1,3}%$/),
        })
      )
      .min(1)
      .max(8),
    stats: z
      .array(
        z.object({
          target: z.number().min(0).max(1_000_000_000),
          decimals: z.number().int().min(0).max(2),
          useGrouping: z.boolean(),
          suffix: t(8),
          caption: t(40).min(1),
        })
      )
      .min(2)
      .max(6),
    inquireLabel: t(30).min(1),
  }),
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
    photos: z.array(z.object({ url: assetPath, alt: t(200) })).max(5).optional(),
  }),
});
