import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/auth";
import { readDb, writeDb, addActivity } from "@/lib/store";
import { cleanupRemovedUploads, collectMediaNames } from "@/lib/media";
import {
  sqlGetAboutSection,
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
  GalleryItem,
  ServiceContent,
  Testimonial,
  TourismCard,
  Vehicle,
} from "@/types/cms";
import { z } from "zod";
import { assetPath } from "@/lib/siteConfig";

const str = (max: number) => z.string().trim().max(max);
const slugStr = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80);
const optionalAsset = z.union([z.literal(""), assetPath]);

const vehiclesSchema = z.array(
  z.object({
    id: str(80).min(1),
    slug: slugStr,
    name: str(80).min(1),
    shortName: str(60),
    service: z.enum(["rent-a-car", "tourism", "wedding-and-events"]),
    categoryLabel: str(60),
    manufacturer: str(60).optional(),
    backdropWord: str(40).optional(),
    tagline: str(300),
    description: str(3000),
    startingPrice: str(60).optional(),
    priceUnit: str(80).optional(),
    availabilityNote: str(200),
    featured: z.boolean(),
    active: z.boolean(),
    archived: z.boolean(),
    image: assetPath,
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
    whatsappNumber: str(40),
    ctaLabel: str(60),
    href: z.string().startsWith("/").max(120),
  })
).refine(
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
    service: z.enum(["rent-a-car", "tourism", "wedding-and-events"]),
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
  const [sqlVehicles, sqlGallery, sqlServices, sqlDestinations, sqlTourismCards, sqlExplore, sqlAbout, sqlFeedbacks] = await Promise.all([
    sqlListVehicles(),
    sqlListGallery(),
    sqlListServices(),
    sqlListDestinations(),
    sqlListTourismCards(),
    sqlGetExploreSection(),
    sqlGetAboutSection(),
    sqlListFeedbacks(),
  ]);
  if (sqlVehicles !== null) db.vehicles = sqlVehicles;
  if (sqlGallery !== null) db.gallery = sqlGallery;
  if (sqlServices !== null) {
    db.services = sqlServices;
    if (db.siteContent?.published) db.siteContent.published.services = sqlServices;
  }
  if (sqlDestinations !== null && db.siteContent?.published) {
    db.siteContent.published.destinations = sqlDestinations;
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
  return db;
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = await hydrateFromSqlTables(await readDb());
  const { users: _users, ...safeDb } = db;
  void _users;
  return NextResponse.json({
    session,
    data: safeDb,
  });
}

type AllowedSection =
  | keyof Omit<Database, "users" | "activityLogs">
  | "destinations"
  | "exploreSection"
  | "aboutSection";

export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      section: AllowedSection;
      value: unknown;
      summary?: string;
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
      "testimonials",
      "gallery",
      "seo",
    ];

    if (!allowed.includes(body.section)) {
      return NextResponse.json({ error: "Invalid section key." }, { status: 400 });
    }

    let value = body.value;
    if (body.section === "vehicles") {
      const parsed = vehiclesSchema.safeParse(value);
      if (!parsed.success) {
        const i = parsed.error.issues[0];
        return NextResponse.json({ error: `vehicles.${i.path.join(".")}: ${i.message}` }, { status: 400 });
      }
      value = parsed.data;
    } else if (body.section === "gallery") {
      const parsed = gallerySchema.safeParse(value);
      if (!parsed.success) {
        const i = parsed.error.issues[0];
        return NextResponse.json({ error: `gallery.${i.path.join(".")}: ${i.message}` }, { status: 400 });
      }
      value = parsed.data;
    } else if (body.section === "services") {
      const parsed = servicesSchema.safeParse(value);
      if (!parsed.success) {
        const i = parsed.error.issues[0];
        return NextResponse.json({ error: `services.${i.path.join(".")}: ${i.message}` }, { status: 400 });
      }
      value = parsed.data;
    } else if (body.section === "destinations") {
      const parsed = destinationsSchema.safeParse(value);
      if (!parsed.success) {
        const i = parsed.error.issues[0];
        return NextResponse.json({ error: `destinations.${i.path.join(".")}: ${i.message}` }, { status: 400 });
      }
      value = parsed.data;
    } else if (body.section === "tourismCards") {
      const parsed = tourismCardsSchema.safeParse(value);
      if (!parsed.success) {
        const i = parsed.error.issues[0];
        return NextResponse.json({ error: `tourismCards.${i.path.join(".")}: ${i.message}` }, { status: 400 });
      }
      value = parsed.data;
    } else if (body.section === "exploreSection") {
      const parsed = exploreSectionSchema.safeParse(value);
      if (!parsed.success) {
        const i = parsed.error.issues[0];
        return NextResponse.json({ error: `exploreSection.${i.path.join(".")}: ${i.message}` }, { status: 400 });
      }
      value = parsed.data;
    } else if (body.section === "aboutSection") {
      const parsed = aboutSectionSchema.safeParse(value);
      if (!parsed.success) {
        const i = parsed.error.issues[0];
        return NextResponse.json({ error: `aboutSection.${i.path.join(".")}: ${i.message}` }, { status: 400 });
      }
      value = parsed.data;
    } else if (body.section === "testimonials") {
      const parsed = testimonialsSchema.safeParse(value);
      if (!parsed.success) {
        const i = parsed.error.issues[0];
        return NextResponse.json({ error: `testimonials.${i.path.join(".")}: ${i.message}` }, { status: 400 });
      }
      value = parsed.data;
    }

    const db = await hydrateFromSqlTables(await readDb());
    const beforeMedia = collectMediaNames(db);

    if (body.section === "vehicles") {
      const list = value as Vehicle[];
      await sqlSyncVehicles(list);
      db.vehicles = list;
    } else if (body.section === "gallery") {
      const list = value as GalleryItem[];
      await sqlSyncGallery(list);
      db.gallery = list;
    } else if (body.section === "services") {
      const list = value as ServiceContent[];
      await sqlSyncServices(list);
      db.services = list;
      db.siteContent.published.services = list;
      if (db.siteContent.draft) db.siteContent.draft.services = list;
    } else if (body.section === "destinations") {
      const list = value as DestinationEntry[];
      await sqlSyncDestinations(list);
      db.siteContent.published.destinations = list;
      if (db.siteContent.draft) db.siteContent.draft.destinations = list;
    } else if (body.section === "tourismCards") {
      const list = value as TourismCard[];
      await sqlSyncTourismCards(list);
      db.tourismCards = list;
    } else if (body.section === "exploreSection") {
      const cfg = value as { heading: string; viewAllLabel: string };
      await sqlSaveExploreSection(cfg);
      if (db.siteContent?.published?.home) {
        db.siteContent.published.home.exploreHeading = cfg.heading;
        db.siteContent.published.home.exploreViewAllLabel = cfg.viewAllLabel;
      }
      if (db.siteContent?.draft?.home) {
        db.siteContent.draft.home.exploreHeading = cfg.heading;
        db.siteContent.draft.home.exploreViewAllLabel = cfg.viewAllLabel;
      }
    } else if (body.section === "aboutSection") {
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
      const nextAbout: AboutPageContent = {
        ...input,
        photoFront: front?.url || "",
        photoFrontAlt: front?.alt || "",
        photoBack: back?.url || "",
        photoBackAlt: back?.alt || "",
      };
      await sqlSaveAboutSection(nextAbout);
      if (db.siteContent?.published) db.siteContent.published.aboutPage = nextAbout;
      if (db.siteContent?.draft) db.siteContent.draft.aboutPage = nextAbout;
    } else if (body.section === "testimonials") {
      const list = value as Testimonial[];
      await sqlSyncFeedbacks(list);
      db.testimonials = list;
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
    await writeDb(db);
    await cleanupRemovedUploads(beforeMedia, db);

    if (body.section === "vehicles") {
      revalidatePath("/");
      revalidatePath("/our-fleet");
      revalidatePath("/rent-a-car");
      revalidatePath("/tourism");
      revalidatePath("/wedding-and-events");
    } else if (body.section === "gallery") {
      revalidatePath("/");
      revalidatePath("/gallery");
    } else if (body.section === "services") {
      revalidatePath("/");
      revalidatePath("/rent-a-car");
      revalidatePath("/tourism");
      revalidatePath("/wedding-and-events");
      revalidatePath("/services/[slug]", "page");
    } else if (body.section === "destinations") {
      revalidatePath("/");
      revalidatePath("/destinations");
      revalidatePath("/destinations/[slug]", "page");
      revalidatePath("/tourism");
    } else if (body.section === "tourismCards") {
      revalidatePath("/tourism");
    } else if (body.section === "exploreSection") {
      revalidatePath("/");
    } else if (body.section === "aboutSection") {
      revalidatePath("/about");
    } else if (body.section === "testimonials") {
      revalidatePath("/");
      revalidatePath("/feedback");
    }

    const { users: _users, ...safeDb } = db;
    void _users;
    return NextResponse.json({ ok: true, data: safeDb });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to save changes." },
      { status: 400 }
    );
  }
}
