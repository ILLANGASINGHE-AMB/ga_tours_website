import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { ADMIN_RESPONSE_HEADERS, getAdminSession } from "@/lib/auth";
import { checkRateLimit, clientIp, rateLimitHeaders } from "@/lib/rateLimit";
import {
  ConcurrentUpdateError,
  SECTION_CONFLICT_MESSAGE,
  addActivity,
  bumpRevision,
  claimRevision,
  parseBaseRevision,
  readDb,
  updateDb,
} from "@/lib/store";
import { cleanupRemovedUploads, collectMediaNames } from "@/lib/media";
import {
  mergeSqlDestinations,
  mergeSqlServices,
  mergeSqlVehicles,
  sqlGetAboutSection,
  sqlGetEventsPage,
  sqlGetRentCarPage,
  sqlGetTourismPage,
  sqlSaveEventsPage,
  sqlSaveRentCarPage,
  sqlListFaqs,
  sqlSaveTourismPage,
  sqlSyncFaqs,
  sqlGetExploreSection,
  sqlListDestinations,
  sqlListFeedbacks,
  sqlListGallery,
  sqlListServices,
  sqlListTourismCards,
  sqlListVehicles,
  sqlSaveAboutSection,
  sqlSaveExploreSection,
  sqlSyncDestinations,
  sqlSyncFeedbacks,
  sqlSyncGallery,
  sqlSyncServices,
  sqlSyncTourismCards,
  sqlSyncVehicles,
} from "@/lib/sqlCatalog";
import type {
  AboutPageContent,
  Database,
  DestinationEntry,
  FAQItem,
  GalleryItem,
  ServiceContent,
  Testimonial,
  TourismCard,
  Vehicle,
} from "@/types/cms";
import { z } from "zod";
import { USE_SUPABASE } from "@/lib/backend";
import { assetPath } from "@/lib/siteConfig";
import { TOURISM_PAGE_KEYS, type TourismPageContent } from "@/lib/tourismPage";
import { RENT_CAR_PAGE_KEYS, type RentCarPageContent } from "@/lib/rentCarPage";
import { EVENTS_PAGE_KEYS, type EventsPageContent } from "@/lib/eventsPage";

const str = (max: number) => z.string().trim().max(max);
const slugStr = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80);
const optionalAsset = z.union([z.literal(""), assetPath]);
const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine(
    (v) => v === "" || v.startsWith("/") || v.startsWith("https://") || v.startsWith("http://"),
    "Must be empty, a relative path, or an http(s) URL."
  );

const MAX_ADMIN_JSON_BYTES = 512 * 1024;

const settingsSchema = z.object({
  companyName: str(120).min(1),
  tagline: str(240),
  logoText: str(80),
  logoSubtext: str(80),
  phone: str(40),
  email: str(160),
  address: str(240),
  serviceArea: str(300),
  businessHours: str(160),
  mapEmbedUrl: optionalUrl,
  mapDirectionsUrl: optionalUrl,
  whatsappDefault: str(40),
  whatsappRentACar: str(40),
  whatsappTourism: str(40),
  whatsappEvents: str(40),
  facebookUrl: optionalUrl,
  instagramUrl: optionalUrl,
  tiktokUrl: optionalUrl,
  searchConsoleVerification: str(200),
  robotsDisallowPaths: z.array(z.string().trim().startsWith("/").max(120)).max(30),
  aboutHeadline: str(240),
  aboutStory: str(8000),
  aboutStats: z.array(z.object({ label: str(60), value: str(60) })).max(10),
  privacyPolicy: str(20000),
  termsAndConditions: str(20000),
});

const heroSchema = z.object({
  eyebrow: str(120),
  headline: str(240),
  subheadline: str(500),
  primaryCtaLabel: str(80),
  primaryCtaLink: optionalUrl,
  secondaryCtaLabel: str(80),
  secondaryCtaLink: optionalUrl,
  image: optionalAsset,
  alignment: z.enum(["left", "center"]),
});

const homepageSectionsSchema = z.array(
  z.object({
    id: z.enum([
      "hero",
      "services",
      "featured-vehicles",
      "why-choose-us",
      "about-preview",
      "testimonials",
      "gallery-preview",
      "contact",
    ]),
    label: str(80).min(1),
    visible: z.boolean(),
    order: z.number(),
  })
).max(20);

const whyChooseUsSchema = z.array(
  z.object({
    id: str(80).min(1),
    title: str(120).min(1),
    description: str(500),
    icon: z.enum(["shield", "clock", "sparkles", "car", "award", "compass"]),
    order: z.number(),
  })
).max(20);

const navigationSchema = z.array(
  z.object({
    id: str(80).min(1),
    label: str(80).min(1),
    href: optionalUrl,
    location: z.enum(["header", "footer"]),
    visible: z.boolean(),
    order: z.number(),
  })
).max(40);

const faqsSchema = z.array(
  z.object({
    id: str(80).min(1),
    service: slugStr,
    question: str(300).min(1),
    answer: str(2000).min(1),
    order: z.number(),
    visible: z.boolean(),
  })
).max(60);

const seoSchema = z.array(
  z.object({
    path: z.string().trim().startsWith("/").max(160),
    title: str(200),
    description: str(400),
    canonicalUrl: optionalUrl,
    ogImage: optionalAsset,
    indexable: z.boolean(),
  })
).max(80);

const vehiclesSchema = z.array(
  z.object({
    id: str(80).min(1),
    slug: slugStr,
    name: str(80).min(1),
    shortName: str(60),
    service: slugStr,
    categoryLabel: str(60),
    manufacturer: str(60).optional(),
    backdropWord: str(40).optional(),
    heroHeadline: str(120).optional(),
    tagline: str(300),
    description: str(3000),
    startingPrice: str(60).optional(),
    startingPriceForeign: str(60).optional(),
    priceUnit: str(80).optional(),
    availabilityNote: str(200),
    featured: z.boolean(),
    active: z.boolean(),
    archived: z.boolean(),
    image: optionalAsset,
    cutoutImage: optionalAsset.optional(),
    galleryImages: z.array(assetPath).max(20),
    features: z.array(str(120)).max(30),
    specs: z.object({
      capacity: str(60),
      transmission: z.enum(["Automatic", "Manual", "CVT Hybrid"]),
      fuelType: z.enum(["Petrol", "Diesel", "Hybrid"]),
      luggage: str(60),
      ac: str(60),
      driverOption: str(60),
      year: str(10),
      color: str(40),
      swatch: z.union([z.literal(""), z.string().regex(/^#[0-9a-fA-F]{6}$/)]).optional(),
    }),
    order: z.number(),
  })
).refine(
  (v) =>
    new Set(v.map((x) => x.slug)).size === v.length &&
    new Set(v.map((x) => x.id)).size === v.length,
  "Duplicate vehicle slug or id."
);

const gallerySchema = z.array(
  z.object({
    id: str(80).min(1),
    title: str(120).min(1),
    caption: str(400),
    category: z.enum(["Vehicles", "Tourism", "Weddings", "Events", "Company"]),
    image: assetPath,
    alt: str(200),
    featured: z.boolean(),
    visible: z.boolean(),
    order: z.number(),
  })
).refine(
  (items) => new Set(items.map((x) => x.id)).size === items.length,
  "Duplicate gallery item id."
);

const serviceSectionSchema = z.object({
  id: str(80).min(1),
  title: str(140).min(1),
  description: str(1200),
  image: optionalAsset.optional(),
  points: z.array(str(200)).max(12).optional(),
});

const servicesSchema = z.array(
  z.object({
    slug: slugStr,
    title: str(100).min(1),
    shortTitle: str(60),
    badge: str(60),
    summary: str(400),
    description: str(3000),
    image: optionalAsset,
    highlights: z.array(str(160)).max(20),
    useCases: z.array(str(160)).max(20),
    requirements: z.array(str(200)).max(20).optional(),
    sections: z.array(serviceSectionSchema).max(20).optional(),
    whatsappNumber: str(40),
    ctaLabel: str(60),
    href: z.string().startsWith("/").max(120),
  })
).max(24).refine(
  (items) => new Set(items.map((x) => x.slug)).size === items.length,
  "Duplicate service slug."
);

const destinationsSchema = z.array(
  z.object({
    slug: slugStr,
    name: str(80).min(1),
    area: str(80),
    description: str(2000),
    image: optionalAsset,
    heroImage: optionalAsset.optional(),
    galleryImages: z.array(assetPath).max(12).optional(),
    highlights: z.array(str(120)).max(20),
    nearby: z.array(str(120)).max(20),
  })
).refine(
  (items) => new Set(items.map((x) => x.slug)).size === items.length,
  "Duplicate destination slug."
);

const tourismCardsSchema = z.array(
  z.object({
    id: str(80).min(1),
    title: str(100).min(1),
    tripType: str(80),
    description: str(500),
    image: optionalAsset,
    order: z.number(),
  })
).refine(
  (items) => new Set(items.map((x) => x.id)).size === items.length,
  "Duplicate tourism card id."
);

const tourismPageSchema = z.object(
  Object.fromEntries(TOURISM_PAGE_KEYS.map((k) => [k, str(600).min(1)])) as Record<
    (typeof TOURISM_PAGE_KEYS)[number],
    z.ZodString
  >
);

const rentCarPageSchema = z.object(
  Object.fromEntries(RENT_CAR_PAGE_KEYS.map((k) => [k, str(1200).min(1)])) as Record<
    (typeof RENT_CAR_PAGE_KEYS)[number],
    z.ZodString
  >
);

const eventsPageSchema = z.object(
  Object.fromEntries(EVENTS_PAGE_KEYS.map((k) => [k, str(1200).min(1)])) as Record<
    (typeof EVENTS_PAGE_KEYS)[number],
    z.ZodString
  >
);

const exploreSectionSchema = z.object({
  heading: str(80).min(1),
  viewAllLabel: str(40),
});

const aboutSectionSchema = z.object({
  eyebrow: str(40),
  headline: str(200).min(1),
  story: str(6000),
  coverageTitle: str(60),
  ctaLabel: str(40),
  stats: z.array(z.object({ label: str(40), value: str(40) })).max(6),
  photos: z.array(z.object({ url: assetPath, alt: str(200) })).max(5),
});

const testimonialsSchema = z.array(
  z.object({
    id: str(80).min(1),
    customerName: str(80).min(1),
    email: str(160).optional(),
    location: str(80),
    service: slugStr,
    rating: z.number().int().min(1).max(5),
    message: str(1500).min(1),
    status: z.enum(["Pending", "Approved", "Rejected"]),
    published: z.boolean(),
    consentGiven: z.boolean(),
    createdAt: z.string(),
  })
).refine(
  (items) => new Set(items.map((x) => x.id)).size === items.length,
  "Duplicate feedback id."
);

export const dynamic = "force-dynamic";

async function hydrateFromSqlTables(db: Database) {
  const [sqlVehicles, sqlGallery, sqlServices, sqlDestinations, sqlTourismCards, sqlExplore, sqlAbout, sqlFeedbacks, sqlTourismPage, sqlFaqs, sqlRentCarPage, sqlEventsPage] = await Promise.all([

    sqlListVehicles(),
    sqlListGallery(),
    sqlListServices(),
    sqlListDestinations(),
    sqlListTourismCards(),
    sqlGetExploreSection(),
    sqlGetAboutSection(),
    sqlListFeedbacks(),
    sqlGetTourismPage(),
    sqlListFaqs(),
    sqlGetRentCarPage(),
    sqlGetEventsPage(),
  ]);
  const mergedVehicles = mergeSqlVehicles(sqlVehicles, db.vehicles ?? []);
  if (mergedVehicles !== null) db.vehicles = mergedVehicles;
  if (sqlGallery !== null) db.gallery = sqlGallery;
  const mergedServices = mergeSqlServices(
    sqlServices,
    db.siteContent?.published?.services ?? db.services ?? []
  );
  if (mergedServices !== null) {
    db.services = mergedServices;
    if (db.siteContent?.published) db.siteContent.published.services = mergedServices;
  }
  const mergedDestinations = mergeSqlDestinations(
    sqlDestinations,
    db.siteContent?.published?.destinations ?? []
  );
  if (mergedDestinations !== null && db.siteContent?.published) {
    db.siteContent.published.destinations = mergedDestinations;
  }
  if (sqlTourismCards !== null) db.tourismCards = sqlTourismCards;
  if (sqlExplore !== null && db.siteContent?.published?.home) {
    db.siteContent.published.home.exploreHeading = sqlExplore.heading;
    db.siteContent.published.home.exploreViewAllLabel = sqlExplore.viewAllLabel;
  }
  if (sqlAbout !== null && db.siteContent?.published) {
    db.siteContent.published.aboutPage = sqlAbout;
  }
  if (sqlFeedbacks !== null) {
    db.testimonials = sqlFeedbacks;
  }
  if (sqlTourismPage !== null) db.tourismPage = sqlTourismPage;
  if (sqlRentCarPage !== null) db.rentCarPage = sqlRentCarPage;
  if (sqlEventsPage !== null) db.eventsPage = sqlEventsPage;
  if (sqlFaqs !== null) db.faqs = sqlFaqs;
  return db;
}

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: ADMIN_RESPONSE_HEADERS });
  }
  const limit = checkRateLimit("admin_data_get", `${clientIp(request)}|${session.userId}`, {
    limit: 120,
    windowMs: 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down." },
      { status: 429, headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  }
  const db = await hydrateFromSqlTables(await readDb());
  const { users: _users, ...safeDb } = db;
  void _users;
  return NextResponse.json(
    { session, data: safeDb },
    { headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
  );
}

type AllowedSection =
  | keyof Omit<Database, "users" | "activityLogs">
  | "destinations"
  | "exploreSection"
  | "aboutSection";

export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: ADMIN_RESPONSE_HEADERS });
  }

  const limit = checkRateLimit("admin_data_patch", `${clientIp(request)}|${session.userId}`, {
    limit: 60,
    windowMs: 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many save requests. Please wait a moment." },
      { status: 429, headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  }

  const contentLength = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_ADMIN_JSON_BYTES) {
    return NextResponse.json(
      { error: "Payload too large." },
      { status: 413, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  try {
    const rawText = await request.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_ADMIN_JSON_BYTES) {
      return NextResponse.json(
        { error: "Payload too large." },
        { status: 413, headers: ADMIN_RESPONSE_HEADERS }
      );
    }
    const body = JSON.parse(rawText) as {
      section: AllowedSection;
      value: unknown;
      summary?: string;
      baseRevision?: number;
    };

    const allowed: AllowedSection[] = [
      "settings",
      "hero",
      "homepageSections",
      "whyChooseUs",
      "navigation",
      "vehicles",
      "services",
      "tourismCards",
      "destinations",
      "exploreSection",
      "aboutSection",
      "faqs",
      "tourismPage",
      "rentCarPage",
      "eventsPage",
      "testimonials",
      "gallery",
      "seo",
    ];

    if (!allowed.includes(body.section)) {
      return NextResponse.json({ error: "Invalid section key." }, { status: 400, headers: ADMIN_RESPONSE_HEADERS });
    }

    const schemaMap: Record<string, z.ZodTypeAny> = {
      settings: settingsSchema,
      hero: heroSchema,
      homepageSections: homepageSectionsSchema,
      whyChooseUs: whyChooseUsSchema,
      navigation: navigationSchema,
      faqs: faqsSchema,
      seo: seoSchema,
      vehicles: vehiclesSchema,
      gallery: gallerySchema,
      services: servicesSchema,
      destinations: destinationsSchema,
      tourismCards: tourismCardsSchema,
      tourismPage: tourismPageSchema,
      rentCarPage: rentCarPageSchema,
      eventsPage: eventsPageSchema,
      exploreSection: exploreSectionSchema,
      aboutSection: aboutSectionSchema,
      testimonials: testimonialsSchema,
    };

    const sectionSchema = schemaMap[body.section];
    if (!sectionSchema) {
      return NextResponse.json({ error: "Unsupported section." }, { status: 400, headers: ADMIN_RESPONSE_HEADERS });
    }
    const parsed = sectionSchema.safeParse(body.value);
    if (!parsed.success) {
      const i = parsed.error.issues[0];
      return NextResponse.json(
        { error: `${body.section}.${i.path.join(".")}: ${i.message}` },
        { status: 400, headers: ADMIN_RESPONSE_HEADERS }
      );
    }
    const value = parsed.data;

    // Claim the section first: if someone else saved it since this admin loaded it, stop here,
    // before any SQL table or the JSON document is touched.
    if (!(await claimRevision(body.section, parseBaseRevision(body.baseRevision)))) {
      return NextResponse.json(
        { error: SECTION_CONFLICT_MESSAGE, conflict: true },
        { status: 409, headers: ADMIN_RESPONSE_HEADERS }
      );
    }

    // Photos referenced before this save, so ones no longer used can be deleted afterwards.
    const beforeMedia = collectMediaNames(await hydrateFromSqlTables(await readDb()));

    let nextAbout: AboutPageContent | null = null;
    if (body.section === "aboutSection") {
      const input = value as {
        eyebrow: string;
        headline: string;
        story: string;
        coverageTitle: string;
        ctaLabel: string;
        stats: { label: string; value: string }[];
        photos: { url: string; alt: string }[];
      };
      const front = input.photos[0];
      const back = input.photos[1] ?? input.photos[0];
      nextAbout = {
        ...input,
        photoFront: front?.url || "",
        photoFrontAlt: front?.alt || "",
        photoBack: back?.url || "",
        photoBackAlt: back?.alt || "",
      };
    }

    // 1. SQL table writes: run exactly once, before the JSON document save below.
    if (body.section === "vehicles") {
      await sqlSyncVehicles(value as Vehicle[]);
    } else if (body.section === "gallery") {
      await sqlSyncGallery(value as GalleryItem[]);
    } else if (body.section === "services") {
      await sqlSyncServices(value as ServiceContent[]);
    } else if (body.section === "destinations") {
      await sqlSyncDestinations(value as DestinationEntry[]);
    } else if (body.section === "tourismCards") {
      await sqlSyncTourismCards(value as TourismCard[]);
    } else if (body.section === "exploreSection") {
      await sqlSaveExploreSection(value as { heading: string; viewAllLabel: string });
    } else if (body.section === "aboutSection" && nextAbout) {
      await sqlSaveAboutSection(nextAbout);
    } else if (body.section === "tourismPage") {
      const saved = await sqlSaveTourismPage(value as TourismPageContent);
      if (!saved && USE_SUPABASE) {
        throw new Error(
          "The tourism_page table was not found. Run supabase/migrations/20261224_10_tourism_page.sql in the Supabase SQL Editor, then save again."
        );
      }
    } else if (body.section === "rentCarPage") {
      const saved = await sqlSaveRentCarPage(value as RentCarPageContent);
      if (!saved && USE_SUPABASE) {
        throw new Error(
          "The rent_a_car_page table was not found. Run supabase/migrations/20261224_11_rent_a_car_page.sql in the Supabase SQL Editor, then save again."
        );
      }
    } else if (body.section === "eventsPage") {
      const saved = await sqlSaveEventsPage(value as EventsPageContent);
      if (!saved && USE_SUPABASE) {
        throw new Error(
          "The events_page table was not found. Run supabase/migrations/20261224_12_events_page.sql in the Supabase SQL Editor, then save again."
        );
      }
    } else if (body.section === "faqs") {
      await sqlSyncFaqs(value as FAQItem[]);
    } else if (body.section === "testimonials") {
      await sqlSyncFeedbacks(value as Testimonial[]);
    }

    // 2. JSON document: atomic update that only touches this one section, so a review or another
    //    admin's save made at the same moment is kept instead of overwritten.
    const db = await updateDb(async (fresh) => {
      const db = await hydrateFromSqlTables(fresh);
      if (body.section === "vehicles") {
        db.vehicles = value as Vehicle[];
      } else if (body.section === "gallery") {
        db.gallery = value as GalleryItem[];
      } else if (body.section === "services") {
        const list = value as ServiceContent[];
        db.services = list;
        db.siteContent.published.services = list;
        if (db.siteContent.draft) db.siteContent.draft.services = list;
      } else if (body.section === "destinations") {
        const list = value as DestinationEntry[];
        db.siteContent.published.destinations = list;
        if (db.siteContent.draft) db.siteContent.draft.destinations = list;
      } else if (body.section === "tourismCards") {
        db.tourismCards = value as TourismCard[];
      } else if (body.section === "exploreSection") {
        const cfg = value as { heading: string; viewAllLabel: string };
        if (db.siteContent?.published?.home) {
          db.siteContent.published.home.exploreHeading = cfg.heading;
          db.siteContent.published.home.exploreViewAllLabel = cfg.viewAllLabel;
        }
        if (db.siteContent?.draft?.home) {
          db.siteContent.draft.home.exploreHeading = cfg.heading;
          db.siteContent.draft.home.exploreViewAllLabel = cfg.viewAllLabel;
        }
      } else if (body.section === "aboutSection" && nextAbout) {
        if (db.siteContent?.published) db.siteContent.published.aboutPage = nextAbout;
        if (db.siteContent?.draft) db.siteContent.draft.aboutPage = nextAbout;
      } else if (body.section === "tourismPage") {
        db.tourismPage = value as TourismPageContent;
      } else if (body.section === "rentCarPage") {
        db.rentCarPage = value as RentCarPageContent;
      } else if (body.section === "eventsPage") {
        db.eventsPage = value as EventsPageContent;
      } else if (body.section === "faqs") {
        db.faqs = value as FAQItem[];
      } else if (body.section === "testimonials") {
        db.testimonials = value as Testimonial[];
      } else {
        (db as unknown as Record<string, unknown>)[body.section] = value;
      }
      addActivity(
        db,
        session.name,
        "CMS Updated",
        body.section,
        body.summary || `Updated ${body.section} content in Admin Panel.`
      );
      // These sections are also part of the page-content editor's data.
      if (["services", "destinations", "exploreSection", "aboutSection"].includes(body.section)) {
        bumpRevision(db, "siteContent");
      }
      return db;
    });
    await cleanupRemovedUploads(beforeMedia, db);

    // Flush shared Next.js Data Cache tags after writes finish so every Vercel instance sees updates immediately
    revalidateTag("site-data");
    revalidateTag("sql-catalog");
    if (body.section === "vehicles") {
      revalidateTag("sql-vehicles");
      revalidatePath("/");
      revalidatePath("/our-fleet");
      revalidatePath("/rent-a-car");
      revalidatePath("/rent-a-car/[slug]", "page");
      revalidatePath("/tourism");
      revalidatePath("/tourism/[slug]", "page");
      revalidatePath("/wedding-and-events");
      revalidatePath("/wedding-and-events/[slug]", "page");
      revalidatePath("/services/[slug]", "page");
      revalidatePath("/sitemap.xml");
    } else if (body.section === "gallery") {
      revalidatePath("/");
      revalidatePath("/gallery");
      revalidatePath("/gallery/[slug]", "page");
    } else if (body.section === "services") {
      revalidatePath("/", "layout");
      revalidatePath("/our-fleet");
      revalidatePath("/rent-a-car");
      revalidatePath("/tourism");
      revalidatePath("/wedding-and-events");
      revalidatePath("/services/[slug]", "page");
      revalidatePath("/sitemap.xml");
    } else if (body.section === "destinations") {
      revalidatePath("/");
      revalidatePath("/destinations");
      revalidatePath("/destinations/[slug]", "page");
      revalidatePath("/tourism");
      revalidatePath("/sitemap.xml");
    } else if (body.section === "tourismCards" || body.section === "tourismPage") {
      revalidatePath("/tourism");
      revalidatePath("/tourism/[slug]", "page");
    } else if (body.section === "rentCarPage") {
      revalidatePath("/rent-a-car");
      revalidatePath("/rent-a-car/[slug]", "page");
    } else if (body.section === "eventsPage") {
      revalidatePath("/wedding-and-events");
      revalidatePath("/wedding-and-events/[slug]", "page");
    } else if (body.section === "faqs") {
      revalidatePath("/tourism");
      revalidatePath("/rent-a-car");
      revalidatePath("/wedding-and-events");
    } else if (body.section === "exploreSection") {
      revalidatePath("/");
    } else if (body.section === "aboutSection") {
      revalidatePath("/about");
    } else if (body.section === "testimonials") {
      revalidatePath("/");
      revalidatePath("/feedback");
    } else {
      revalidatePath("/", "layout");
      revalidatePath("/sitemap.xml");
      revalidatePath("/robots.txt");
    }

    const { users: _users, ...safeDb } = db;
    void _users;
    return NextResponse.json(
      { ok: true, data: safeDb },
      { headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  } catch (e) {
    console.error("Admin PATCH /api/admin/data error:", e);
    const msg =
      e instanceof ConcurrentUpdateError
        ? e.message
        : e instanceof Error && (e.message.includes("20261224_08_editable_services.sql") || e.message.includes("20261224_10_tourism_page.sql") || e.message.includes("20261224_11_rent_a_car_page.sql") || e.message.includes("20261224_12_events_page.sql"))
        ? e.message
        : "Failed to save changes.";
    return NextResponse.json(
      { error: msg },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
}
