import { cache } from "react";
import { revalidateTag } from "next/cache";
import { USE_SUPABASE, supabaseHeaders, supabaseUrl } from "@/lib/backend";

function safeRevalidateTag(tag: string) {
  try {
    revalidateTag(tag);
  } catch {
    // Ignore outside Next.js request context.
  }
}
import { mergeTourismPage, type TourismPageContent } from "@/lib/tourismPage";
import { mergeRentCarPage, type RentCarPageContent } from "@/lib/rentCarPage";
import { mergeEventsPage, type EventsPageContent } from "@/lib/eventsPage";
import type {
  AboutPageContent,
  AboutPhoto,
  DestinationEntry,
  FAQItem,
  GalleryItem,
  ServiceContent,
  ServiceInfoSection,
  Testimonial,
  TourismCard,
  Vehicle,
} from "@/types/cms";

/**
 * Supabase Postgres REST repository for the 4 normalized catalog tables:
 *   - public.gallery_items
 *   - public.vehicles
 *   - public.services
 *   - public.destinations
 *
 * Returns `null` when Supabase is disabled or when a table does not exist yet (404/PGRST205),
 * allowing callers to fall back gracefully to site_data until `supabase/schema.sql` is run.
 * Once a table exists, returns the exact database rows (even if empty — never resurrects hardcoded items).
 */

function isMissingTable(status: number, body: string): boolean {
  if (status === 404) return true;
  return body.includes("PGRST205") || body.includes("does not exist");
}

const SQL_TTL_MS = 60_000;
const sqlReadCache = new Map<string, { value: unknown; expiresAt: number }>();

function invalidateSqlCache(table?: string) {
  if (!table) {
    sqlReadCache.clear();
    safeRevalidateTag("sql-catalog");
    return;
  }
  for (const k of sqlReadCache.keys()) {
    if (k.startsWith(`${table}:`)) sqlReadCache.delete(k);
  }
  safeRevalidateTag(`sql-${table}`);
  safeRevalidateTag("sql-catalog");
}

async function pgSelect<T>(table: string, query: string): Promise<T[] | null> {
  if (!USE_SUPABASE) return null;
  const cacheKey = `${table}:${query}`;
  const cached = sqlReadCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value as T[] | null;
  }
  try {
    const res = await fetch(`${supabaseUrl()}/rest/v1/${table}?${query}`, {
      headers: supabaseHeaders(),
      next: { revalidate: 60, tags: ["sql-catalog", `sql-${table}`] },
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      if (isMissingTable(res.status, txt)) return null;
      console.error(`Supabase SELECT ${table} failed (${res.status}):`, txt);
      return null;
    }
    const data = (await res.json()) as T[];
    sqlReadCache.set(cacheKey, { value: data, expiresAt: Date.now() + SQL_TTL_MS });
    return data;
  } catch (err) {
    console.error(`Supabase SELECT ${table} error:`, err);
    return null;
  }
}

async function pgSyncTable(
  table: string,
  pk: string,
  rows: Record<string, unknown>[]
): Promise<boolean> {
  if (!USE_SUPABASE) return false;
  invalidateSqlCache(table);
  const base = `${supabaseUrl()}/rest/v1/${table}`;

  // 1. Read existing PKs so deleted rows are removed cleanly
  const existingRes = await fetch(`${base}?select=${encodeURIComponent(pk)}`, {
    headers: supabaseHeaders(),
    cache: "no-store",
  });
  if (!existingRes.ok) {
    const txt = await existingRes.text().catch(() => "");
    if (isMissingTable(existingRes.status, txt)) return false;
    throw new Error(`Supabase read ${table} failed (${existingRes.status}): ${txt}`);
  }
  const existing = (await existingRes.json()) as Record<string, string>[];
  const keep = new Set(rows.map((r) => String(r[pk])));
  const toDelete = existing.map((r) => String(r[pk])).filter((id) => !keep.has(id));

  // 2. Upsert current rows
  if (rows.length > 0) {
    const upsertRes = await fetch(`${base}?on_conflict=${encodeURIComponent(pk)}`, {
      method: "POST",
      headers: supabaseHeaders({
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      }),
      body: JSON.stringify(rows),
      cache: "no-store",
    });
    if (!upsertRes.ok) {
      const txt = await upsertRes.text().catch(() => "");
      throw new Error(`Supabase upsert ${table} failed (${upsertRes.status}): ${txt}`);
    }
  }

  // 3. Delete rows removed in the admin panel
  for (const id of toDelete) {
    const delRes = await fetch(
      `${base}?${encodeURIComponent(pk)}=eq.${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: supabaseHeaders(),
        cache: "no-store",
      }
    );
    if (!delRes.ok) {
      const txt = await delRes.text().catch(() => "");
      console.error(`Supabase delete ${table} ${id} failed (${delRes.status}):`, txt);
    }
  }

  return true;
}

/* ---------- Row mappers ---------- */

interface GalleryRow {
  id: string;
  title: string;
  caption: string;
  category: GalleryItem["category"];
  image_url: string;
  alt_text: string;
  featured: boolean;
  visible: boolean;
  sort_order: number;
}

export const sqlListGallery = cache(async (): Promise<GalleryItem[] | null> => {
  const rows = await pgSelect<GalleryRow>(
    "gallery_items",
    "select=*&order=sort_order.asc,created_at.desc"
  );
  if (!rows) return null;
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    caption: r.caption || "",
    category: r.category,
    image: r.image_url,
    alt: r.alt_text || r.title,
    featured: Boolean(r.featured),
    visible: Boolean(r.visible),
    order: r.sort_order ?? 0,
  }));
});

export async function sqlSyncGallery(items: GalleryItem[]): Promise<boolean> {
  const rows = items.map((g, i) => ({
    id: g.id,
    title: g.title,
    caption: g.caption || "",
    category: g.category,
    image_url: g.image,
    alt_text: g.alt || g.title,
    featured: Boolean(g.featured),
    visible: Boolean(g.visible),
    sort_order: g.order || i + 1,
  }));
  return pgSyncTable("gallery_items", "id", rows);
}

interface VehicleRow {
  id: string;
  slug: string;
  name: string;
  short_name: string;
  service: Vehicle["service"];
  category_label: string;
  manufacturer: string;
  backdrop_word: string;
  hero_headline?: string;
  tagline: string;
  description: string;
  starting_price: string;
  starting_price_foreign?: string;
  price_unit: string;
  availability_note: string;
  featured: boolean;
  active: boolean;
  archived: boolean;
  image_url: string;
  cutout_image_url: string;
  gallery_images: string[];
  features: string[];
  specs: Vehicle["specs"];
  sort_order: number;
}

/** True once migration 10 (vehicles.hero_headline) is detected, so saves never send an unknown column. */
let vehiclesHaveHeroHeadline = false;
/** True once migration 15 (vehicles.starting_price_foreign) is detected, so saves never send an unknown column. */
let vehiclesHaveForeignPrice = false;

export const sqlListVehicles = cache(async (): Promise<Vehicle[] | null> => {
  const rows = await pgSelect<VehicleRow>(
    "vehicles",
    "select=*&order=sort_order.asc,name.asc"
  );
  if (!rows) return null;
  if (rows.length > 0) {
    vehiclesHaveHeroHeadline = "hero_headline" in rows[0];
    vehiclesHaveForeignPrice = "starting_price_foreign" in rows[0];
  }
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    shortName: r.short_name || r.name,
    service: r.service,
    categoryLabel: r.category_label || "",
    manufacturer: r.manufacturer || "",
    backdropWord: r.backdrop_word || "",
    heroHeadline: r.hero_headline || "",
    tagline: r.tagline || "",
    description: r.description || "",
    startingPrice: r.starting_price || "",
    ...( "starting_price_foreign" in r ? { startingPriceForeign: r.starting_price_foreign || "" } : {} ),
    priceUnit: r.price_unit || "",
    availabilityNote: r.availability_note || "Available for inquiry",
    featured: Boolean(r.featured),
    active: Boolean(r.active),
    archived: Boolean(r.archived),
    image: r.image_url,
    cutoutImage: r.cutout_image_url || "",
    galleryImages: Array.isArray(r.gallery_images) ? r.gallery_images : [],
    features: Array.isArray(r.features) ? r.features : [],
    specs: r.specs || {
      capacity: "",
      transmission: "Automatic",
      fuelType: "Petrol",
      luggage: "",
      ac: "",
      driverOption: "",
      year: "",
      color: "",
    },
    order: r.sort_order ?? 0,
  }));
});

/** Preserve `startingPriceForeign` from site_data when migration 15 has not been run on live Postgres yet. */
export function mergeSqlVehicles(
  sqlVehicles: Vehicle[] | null,
  fallbackVehicles: Vehicle[] = []
): Vehicle[] | null {
  if (sqlVehicles === null) return null;
  const byId = new Map(fallbackVehicles.map((v) => [v.id, v]));
  return sqlVehicles.map((v) => {
    if (v.startingPriceForeign !== undefined) return v;
    const prev = byId.get(v.id);
    return prev?.startingPriceForeign !== undefined
      ? { ...v, startingPriceForeign: prev.startingPriceForeign }
      : v;
  });
}

export async function sqlSyncVehicles(vehicles: Vehicle[]): Promise<boolean> {
  const rowsWithForeign = vehicles.map((v, i) => ({
    id: v.id,
    slug: v.slug,
    name: v.name,
    short_name: v.shortName || v.name,
    service: v.service,
    category_label: v.categoryLabel || "",
    manufacturer: v.manufacturer || "",
    backdrop_word: v.backdropWord || "",
    ...(vehiclesHaveHeroHeadline || v.heroHeadline ? { hero_headline: v.heroHeadline || "" } : {}),
    tagline: v.tagline || "",
    description: v.description || "",
    starting_price: v.startingPrice || "",
    ...(vehiclesHaveForeignPrice ? { starting_price_foreign: v.startingPriceForeign || "" } : {}),
    price_unit: v.priceUnit || "",
    availability_note: v.availabilityNote || "Available for inquiry",
    featured: Boolean(v.featured),
    active: Boolean(v.active),
    archived: Boolean(v.archived),
    image_url: v.image,
    cutout_image_url: v.cutoutImage || "",
    gallery_images: v.galleryImages || [],
    features: v.features || [],
    specs: v.specs,
    sort_order: v.order || i + 1,
  }));
  try {
    return await pgSyncTable("vehicles", "id", rowsWithForeign);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (
      msg.includes("starting_price_foreign") &&
      (msg.includes("PGRST204") || msg.includes("42703") || msg.includes("Could not find"))
    ) {
      vehiclesHaveForeignPrice = false;
      const rowsWithoutForeign = rowsWithForeign.map(
        ({ starting_price_foreign: _f, ...rest }) => {
          void _f;
          return rest;
        }
      );
      return pgSyncTable("vehicles", "id", rowsWithoutForeign);
    }
    if (msg.includes("23514") && msg.includes("service")) {
      throw new Error(
        "Supabase vehicles table still restricts services to the 3 original slugs. Run supabase/migrations/20261224_08_editable_services.sql in Supabase SQL Editor, then save again."
      );
    }
    throw err;
  }
}

interface ServiceRow {
  slug: string;
  title: string;
  short_title: string;
  badge: string;
  summary: string;
  description: string;
  image_url: string;
  highlights: string[];
  use_cases: string[];
  requirements: string[];
  sections?: ServiceInfoSection[];
  whatsapp_number: string;
  cta_label: string;
  href: string;
  sort_order: number;
}

export const sqlListServices = cache(async (): Promise<ServiceContent[] | null> => {
  const rows = await pgSelect<ServiceRow>(
    "services",
    "select=*&order=sort_order.asc,slug.asc"
  );
  if (!rows) return null;
  return rows.map((r) => ({
    slug: r.slug,
    title: r.title,
    shortTitle: r.short_title || r.title,
    badge: r.badge || "",
    summary: r.summary || "",
    description: r.description || "",
    image: r.image_url || "",
    highlights: Array.isArray(r.highlights) ? r.highlights : [],
    useCases: Array.isArray(r.use_cases) ? r.use_cases : [],
    requirements: Array.isArray(r.requirements) ? r.requirements : [],
    sections: Array.isArray(r.sections) ? r.sections : undefined,
    whatsappNumber: r.whatsapp_number || "",
    ctaLabel: r.cta_label || "Explore Service",
    href: r.href || `/${r.slug}`,
  }));
});

/** Preserve `sections` from site_data when the live Postgres table has not run migration 08 yet. */
export function mergeSqlServices(
  sqlServices: ServiceContent[] | null,
  fallbackServices: ServiceContent[] = []
): ServiceContent[] | null {
  if (sqlServices === null) return null;
  const bySlug = new Map(fallbackServices.map((s) => [s.slug, s]));
  return sqlServices.map((s) => {
    if (Array.isArray(s.sections)) return s;
    const prev = bySlug.get(s.slug);
    return prev?.sections ? { ...s, sections: prev.sections } : s;
  });
}

export async function sqlSyncServices(services: ServiceContent[]): Promise<boolean> {
  const rowsWithSections = services.map((s, i) => ({
    slug: s.slug,
    title: s.title,
    short_title: s.shortTitle || s.title,
    badge: s.badge || "",
    summary: s.summary || "",
    description: s.description || "",
    image_url: s.image || "",
    highlights: s.highlights || [],
    use_cases: s.useCases || [],
    requirements: s.requirements || [],
    sections: s.sections || [],
    whatsapp_number: s.whatsappNumber || "",
    cta_label: s.ctaLabel || "Explore Service",
    href: s.href || `/${s.slug}`,
    sort_order: i + 1,
  }));
  try {
    return await pgSyncTable("services", "slug", rowsWithSections);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("sections") && (msg.includes("PGRST204") || msg.includes("42703") || msg.includes("Could not find"))) {
      // Migration 08 not applied yet on live Supabase: save core columns to SQL and keep sections in site_data
      const rowsWithoutSections = rowsWithSections.map(({ sections: _sections, ...rest }) => {
        void _sections;
        return rest;
      });
      return pgSyncTable("services", "slug", rowsWithoutSections);
    }
    throw err;
  }
}

interface DestinationRow {
  slug: string;
  name: string;
  area: string;
  description: string;
  image_url: string;
  hero_image_url: string;
  gallery_images?: string[];
  highlights: string[];
  nearby: string[];
  sort_order: number;
}

export const sqlListDestinations = cache(async (): Promise<DestinationEntry[] | null> => {
  const rows = await pgSelect<DestinationRow>(
    "destinations",
    "select=*&order=sort_order.asc,name.asc"
  );
  if (!rows) return null;
  return rows.map((r) => ({
    slug: r.slug,
    name: r.name,
    area: r.area || "",
    description: r.description || "",
    image: r.image_url || "",
    heroImage: r.hero_image_url || r.image_url || "",
    galleryImages: Array.isArray(r.gallery_images) ? r.gallery_images : undefined,
    highlights: Array.isArray(r.highlights) ? r.highlights : [],
    nearby: Array.isArray(r.nearby) ? r.nearby : [],
  }));
});

/** Preserve `galleryImages` from site_data when migration 09 has not been run on live Postgres yet. */
export function mergeSqlDestinations(
  sqlDestinations: DestinationEntry[] | null,
  fallbackDestinations: DestinationEntry[] = []
): DestinationEntry[] | null {
  if (sqlDestinations === null) return null;
  const bySlug = new Map(fallbackDestinations.map((d) => [d.slug, d]));
  return sqlDestinations.map((d) => {
    if (Array.isArray(d.galleryImages)) return d;
    const prev = bySlug.get(d.slug);
    return prev?.galleryImages ? { ...d, galleryImages: prev.galleryImages } : d;
  });
}

export async function sqlSyncDestinations(
  destinations: DestinationEntry[]
): Promise<boolean> {
  const rowsWithGallery = destinations.map((d, i) => ({
    slug: d.slug,
    name: d.name,
    area: d.area || "",
    description: d.description || "",
    image_url: d.image || "",
    hero_image_url: d.heroImage || d.image || "",
    gallery_images: d.galleryImages || [],
    highlights: d.highlights || [],
    nearby: d.nearby || [],
    sort_order: i + 1,
  }));
  try {
    return await pgSyncTable("destinations", "slug", rowsWithGallery);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (
      msg.includes("gallery_images") &&
      (msg.includes("PGRST204") || msg.includes("42703") || msg.includes("Could not find"))
    ) {
      const rowsWithoutGallery = rowsWithGallery.map(
        ({ gallery_images: _gallery, ...rest }) => {
          void _gallery;
          return rest;
        }
      );
      return pgSyncTable("destinations", "slug", rowsWithoutGallery);
    }
    throw err;
  }
}

interface TourismCardRow {
  id: string;
  title: string;
  trip_type: string;
  description: string;
  image_url: string;
  sort_order: number;
}

export const sqlListTourismCards = cache(async (): Promise<TourismCard[] | null> => {
  const rows = await pgSelect<TourismCardRow>(
    "tourism_cards",
    "select=*&order=sort_order.asc,title.asc"
  );
  if (!rows) return null;
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    tripType: r.trip_type || r.title,
    description: r.description || "",
    image: r.image_url || "",
    order: r.sort_order ?? 0,
  }));
});

export async function sqlSyncTourismCards(cards: TourismCard[]): Promise<boolean> {
  const rows = cards.map((c, i) => ({
    id: c.id,
    title: c.title,
    trip_type: c.tripType || c.title,
    description: c.description || "",
    image_url: c.image || "",
    sort_order: c.order || i + 1,
  }));
  return pgSyncTable("tourism_cards", "id", rows);
}

export interface ExploreSectionConfig {
  heading: string;
  viewAllLabel: string;
}

interface ExploreSectionRow {
  id: string;
  heading: string;
  view_all_label: string;
}

export const sqlGetExploreSection = cache(async (): Promise<ExploreSectionConfig | null> => {
  const rows = await pgSelect<ExploreSectionRow>(
    "explore_section",
    "select=*&id=eq.default&limit=1"
  );
  if (!rows || rows.length === 0) return null;
  const r = rows[0];
  return {
    heading: r.heading || "Explore Sri Lanka",
    viewAllLabel: r.view_all_label || "View All",
  };
});

export async function sqlSaveExploreSection(
  config: ExploreSectionConfig
): Promise<boolean> {
  if (!USE_SUPABASE) return false;
  invalidateSqlCache("explore_section");
  const base = `${supabaseUrl()}/rest/v1/explore_section`;
  const res = await fetch(`${base}?on_conflict=id`, {
    method: "POST",
    headers: supabaseHeaders({
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    }),
    body: JSON.stringify([
      {
        id: "default",
        heading: config.heading,
        view_all_label: config.viewAllLabel,
      },
    ]),
    cache: "no-store",
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    if (isMissingTable(res.status, txt)) return false;
    throw new Error(`Supabase upsert explore_section failed (${res.status}): ${txt}`);
  }
  return true;
}

interface AboutSectionRow {
  id: string;
  eyebrow: string;
  headline: string;
  story: string;
  coverage_title: string;
  cta_label: string;
  stats: { label: string; value: string }[];
  photos: AboutPhoto[];
}

export const sqlGetAboutSection = cache(async (): Promise<AboutPageContent | null> => {
  const rows = await pgSelect<AboutSectionRow>(
    "about_section",
    "select=*&id=eq.default&limit=1"
  );
  if (!rows || rows.length === 0) return null;
  const r = rows[0];
  const photos = Array.isArray(r.photos) ? r.photos.slice(0, 5) : [];
  const front = photos[0];
  const back = photos[1] ?? photos[0];
  return {
    eyebrow: r.eyebrow || "Our Story",
    headline: r.headline || "",
    story: r.story || "",
    coverageTitle: r.coverage_title || "Service Coverage",
    ctaLabel: r.cta_label || "Explore Our Fleet",
    stats: Array.isArray(r.stats) ? r.stats : [],
    photos,
    photoFront: front?.url || "",
    photoFrontAlt: front?.alt || "",
    photoBack: back?.url || "",
    photoBackAlt: back?.alt || "",
  };
});

export async function sqlSaveAboutSection(about: AboutPageContent): Promise<boolean> {
  if (!USE_SUPABASE) return false;
  invalidateSqlCache("about_section");
  const photos = (about.photos ?? [
    ...(about.photoFront ? [{ url: about.photoFront, alt: about.photoFrontAlt }] : []),
    ...(about.photoBack ? [{ url: about.photoBack, alt: about.photoBackAlt }] : []),
  ]).slice(0, 5);

  const base = `${supabaseUrl()}/rest/v1/about_section`;
  const res = await fetch(`${base}?on_conflict=id`, {
    method: "POST",
    headers: supabaseHeaders({
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    }),
    body: JSON.stringify([
      {
        id: "default",
        eyebrow: about.eyebrow,
        headline: about.headline,
        story: about.story,
        coverage_title: about.coverageTitle,
        cta_label: about.ctaLabel,
        stats: about.stats,
        photos,
      },
    ]),
    cache: "no-store",
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    if (isMissingTable(res.status, txt)) return false;
    throw new Error(`Supabase upsert about_section failed (${res.status}): ${txt}`);
  }
  return true;
}

interface FeedbackRow {
  id: string;
  name: string;
  email: string;
  location: string;
  service: Testimonial["service"];
  rating: number;
  feedback: string;
  status: Testimonial["status"];
  published: boolean;
  consent_given: boolean;
  created_at: string;
}

export const sqlListFeedbacks = cache(async (): Promise<Testimonial[] | null> => {
  const rows = await pgSelect<FeedbackRow>(
    "feedbacks",
    "select=*&order=created_at.desc"
  );
  if (!rows) return null;
  return rows.map((r) => ({
    id: r.id,
    customerName: r.name,
    email: r.email || "",
    location: r.location || "Sri Lanka",
    service: r.service || "rent-a-car",
    rating: Math.min(5, Math.max(1, Number(r.rating || 5))),
    message: r.feedback,
    status: r.status || "Pending",
    published: Boolean(r.published),
    consentGiven: Boolean(r.consent_given),
    createdAt: r.created_at || new Date().toISOString(),
  }));
});

export async function sqlInsertFeedback(item: Testimonial): Promise<boolean> {
  if (!USE_SUPABASE) return false;
  invalidateSqlCache("feedbacks");
  const base = `${supabaseUrl()}/rest/v1/feedbacks`;
  const res = await fetch(base, {
    method: "POST",
    headers: supabaseHeaders({
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    }),
    body: JSON.stringify([
      {
        id: item.id,
        name: item.customerName,
        email: item.email || "",
        location: item.location || "Sri Lanka",
        service: item.service || "rent-a-car",
        rating: Math.min(5, Math.max(1, Number(item.rating || 5))),
        feedback: item.message,
        status: item.status,
        published: Boolean(item.published),
        consent_given: Boolean(item.consentGiven),
        created_at: item.createdAt,
      },
    ]),
    cache: "no-store",
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    if (isMissingTable(res.status, txt)) return false;
    throw new Error(`Supabase insert feedbacks failed (${res.status}): ${txt}`);
  }
  return true;
}

export async function sqlSyncFeedbacks(items: Testimonial[]): Promise<boolean> {
  const rows = items.map((t) => ({
    id: t.id,
    name: t.customerName,
    email: t.email || "",
    location: t.location || "Sri Lanka",
    service: t.service || "rent-a-car",
    rating: Math.min(5, Math.max(1, Number(t.rating || 5))),
    feedback: t.message,
    status: t.status,
    published: Boolean(t.published),
    consent_given: Boolean(t.consentGiven),
    created_at: t.createdAt || new Date().toISOString(),
  }));
  return pgSyncTable("feedbacks", "id", rows);
}

/* ---------- /tourism page wording (migration 10) ---------- */

interface TourismPageRow {
  id: string;
  content: Record<string, unknown> | null;
}

export const sqlGetTourismPage = cache(async (): Promise<TourismPageContent | null> => {
  const rows = await pgSelect<TourismPageRow>("tourism_page", "select=*&id=eq.default&limit=1");
  if (!rows) return null;
  return mergeTourismPage(rows[0]?.content);
});

export async function sqlSaveTourismPage(content: TourismPageContent): Promise<boolean> {
  if (!USE_SUPABASE) return false;
  invalidateSqlCache("tourism_page");
  const res = await fetch(`${supabaseUrl()}/rest/v1/tourism_page?on_conflict=id`, {
    method: "POST",
    headers: supabaseHeaders({
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    }),
    body: JSON.stringify([{ id: "default", content }]),
    cache: "no-store",
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    if (isMissingTable(res.status, txt)) return false;
    throw new Error(`Supabase upsert tourism_page failed (${res.status}): ${txt}`);
  }
  return true;
}

/* ---------- /rent-a-car page wording (migration 11) ---------- */

export const sqlGetRentCarPage = cache(async (): Promise<RentCarPageContent | null> => {
  const rows = await pgSelect<TourismPageRow>("rent_a_car_page", "select=*&id=eq.default&limit=1");
  if (!rows) return null;
  return mergeRentCarPage(rows[0]?.content);
});

export async function sqlSaveRentCarPage(content: RentCarPageContent): Promise<boolean> {
  if (!USE_SUPABASE) return false;
  invalidateSqlCache("rent_a_car_page");
  const res = await fetch(`${supabaseUrl()}/rest/v1/rent_a_car_page?on_conflict=id`, {
    method: "POST",
    headers: supabaseHeaders({
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    }),
    body: JSON.stringify([{ id: "default", content }]),
    cache: "no-store",
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    if (isMissingTable(res.status, txt)) return false;
    throw new Error(`Supabase upsert rent_a_car_page failed (${res.status}): ${txt}`);
  }
  return true;
}

/* ---------- /wedding-and-events page wording (migration 12) ---------- */

export const sqlGetEventsPage = cache(async (): Promise<EventsPageContent | null> => {
  const rows = await pgSelect<TourismPageRow>("events_page", "select=*&id=eq.default&limit=1");
  if (!rows) return null;
  return mergeEventsPage(rows[0]?.content);
});

export async function sqlSaveEventsPage(content: EventsPageContent): Promise<boolean> {
  if (!USE_SUPABASE) return false;
  invalidateSqlCache("events_page");
  const res = await fetch(`${supabaseUrl()}/rest/v1/events_page?on_conflict=id`, {
    method: "POST",
    headers: supabaseHeaders({
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    }),
    body: JSON.stringify([{ id: "default", content }]),
    cache: "no-store",
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    if (isMissingTable(res.status, txt)) return false;
    throw new Error(`Supabase upsert events_page failed (${res.status}): ${txt}`);
  }
  return true;
}

/* ---------- FAQs (migration 10) ---------- */

interface FaqRow {
  id: string;
  service: string;
  question: string;
  answer: string;
  visible: boolean;
  sort_order: number;
}

export const sqlListFaqs = cache(async (): Promise<FAQItem[] | null> => {
  const rows = await pgSelect<FaqRow>("faqs", "select=*&order=sort_order.asc,id.asc");
  if (!rows) return null;
  return rows.map((r) => ({
    id: r.id,
    service: r.service as FAQItem["service"],
    question: r.question,
    answer: r.answer,
    order: r.sort_order ?? 0,
    visible: Boolean(r.visible),
  }));
});

export async function sqlSyncFaqs(items: FAQItem[]): Promise<boolean> {
  const rows = items.map((f, i) => ({
    id: f.id,
    service: f.service,
    question: f.question,
    answer: f.answer,
    visible: Boolean(f.visible),
    sort_order: f.order || i + 1,
  }));
  return pgSyncTable("faqs", "id", rows);
}
