import { cache } from "react";
import {
  MAIN_KEY,
  StorageNotConfiguredError,
  USE_SUPABASE,
  kvCompareAndSet,
  kvGet,
  kvGetVersioned,
  kvInsertIfMissing,
  kvSet,
} from "@/lib/backend";
import { DEFAULT_TOURISM_CARDS, createSeedDatabase } from "@/lib/seed";
import type { Database } from "@/types/cms";
import { generateId } from "@/lib/utils";
import { mergeTourismPage } from "@/lib/tourismPage";
import { mergeRentCarPage } from "@/lib/rentCarPage";
import { mergeEventsPage } from "@/lib/eventsPage";
import { createDefaultSiteConfigState } from "@/lib/siteConfig";
import { DEFAULT_FREIGHT, DEFAULT_HERO, DEFAULT_MARQUEE, DEFAULT_NAV, DEFAULT_WHY, createDefaultSiteContentState } from "@/lib/siteContent";
import {
  mergeSqlDestinations,
  mergeSqlServices,
  mergeSqlVehicles,
  sqlListDestinations,
  sqlGetEventsPage,
  sqlGetRentCarPage,
  sqlGetTourismPage,
  sqlListFaqs,
  sqlListFeedbacks,
  sqlListGallery,
  sqlListServices,
  sqlListTourismCards,
  sqlListVehicles,
} from "@/lib/sqlCatalog";

function migrate(parsed: Database): Database {
  if (!parsed.siteConfig) parsed.siteConfig = createDefaultSiteConfigState();
  if (!parsed.siteContent) parsed.siteContent = createDefaultSiteContentState(parsed.services, parsed.settings);
  if (!Array.isArray(parsed.tourismCards)) parsed.tourismCards = structuredClone(DEFAULT_TOURISM_CARDS);
  for (const v of [parsed.siteContent.published, parsed.siteContent.draft, parsed.siteContent.previous]) {
    if (!v) continue;
    if (!v.freight) v.freight = structuredClone(DEFAULT_FREIGHT);
    if (!v.marquee) v.marquee = [...DEFAULT_MARQUEE];
    if (!v.why) v.why = structuredClone(DEFAULT_WHY);
    if (!v.hero) v.hero = structuredClone(DEFAULT_HERO);
    for (const sl of v.hero.slides) {
      if (!sl.mobileTitle) sl.mobileTitle = sl.lines.join(" ");
      if (!sl.mobileImage) sl.mobileImage = sl.image;
    }
    if (!v.nav) {
      v.nav = structuredClone(DEFAULT_NAV);
    } else if (
      Array.isArray(v.nav.menu) &&
      v.nav.menu.length >= 2 &&
      v.nav.menu[0]?.href === "/destinations" &&
      v.nav.menu[1]?.href === "/"
    ) {
      // Upgrade legacy menu order (which placed Destinations above Home) while preserving any custom links
      const canonical = DEFAULT_NAV.menu.map((item) => ({ ...item }));
      const known = new Set(canonical.map((item) => item.href));
      const extras = v.nav.menu.filter((item) => !known.has(item.href));
      v.nav = { ...v.nav, menu: [...canonical, ...extras] };
    }
    if (!v.images) v.images = {};
  }
  return parsed;
}

/** Read the whole site database. Creates it from the starter data the first time. */
export async function readDb(): Promise<Database> {
  const found = await kvGet<Database>(MAIN_KEY, { fresh: true });
  if (found) return migrate(found);

  const seed = createSeedDatabase();
  try {
    await kvInsertIfMissing(MAIN_KEY, seed);
  } catch (e) {
    if (!(e instanceof StorageNotConfiguredError)) throw e;
    // Not configured on a serverless host: serve the starter data read-only so the public site still loads.
    return seed;
  }
  return migrate((await kvGet<Database>(MAIN_KEY, { fresh: true })) ?? seed);
}

/** Fast cached read for public page rendering (per-request deduped + short TTL invalidated on write). */
export const readDbCached = cache(async (): Promise<Database> => {
  const found = await kvGet<Database>(MAIN_KEY);
  if (found) return migrate(found);
  return readDb();
});

/* ---------- Per-section revisions (stops two admins overwriting each other's edits) ---------- */

export const SECTION_CONFLICT_MESSAGE =
  "Someone else changed this section (or a new review arrived) after you opened it. " +
  "Reload the page to see the latest version, then make your change again.";

/** Header the admin editors send with the revision of the data they started editing. */
export const BASE_REVISION_HEADER = "x-base-revision";

export function revisionOf(db: Database, key: string): number {
  return db.revisions?.[key] ?? 0;
}

export function bumpRevision(db: Database, ...keys: string[]): void {
  const revisions = (db.revisions ??= {});
  for (const key of keys) revisions[key] = (revisions[key] ?? 0) + 1;
}

/** A client-sent revision, or null when none was sent (then no conflict check is made). */
export function parseBaseRevision(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

/**
 * Atomically check that `key` is still at `base` and claim it by bumping its revision.
 * Returns false if someone else changed it first. Call this BEFORE writing anything else.
 */
export async function claimRevision(key: string, base: number | null): Promise<boolean> {
  return updateDb((db, tx) => {
    if (base !== null && revisionOf(db, key) !== base) {
      tx.noWrite();
      return false;
    }
    bumpRevision(db, key);
    return true;
  });
}

export class ConcurrentUpdateError extends Error {
  constructor() {
    super("The site is busy saving other changes. Please try again.");
  }
}

export interface UpdateTx {
  /** Finish without saving (e.g. validation failed). */
  noWrite(): void;
}

const MAX_UPDATE_ATTEMPTS = 6;
let localQueue: Promise<unknown> = Promise.resolve();

/**
 * The only way to change the site database. Prevents lost updates between overlapping requests.
 *
 * `mutate` gets a fresh copy of the database, changes it and returns a result. If another request
 * saved in the meantime, the latest data is read again and `mutate` runs again, so nobody's change is
 * silently overwritten. Because it can run more than once, `mutate` must only change `db`: do side
 * effects (SQL table syncs, file deletes, audit logs) before or after calling updateDb.
 */
export async function updateDb<T>(mutate: (db: Database, tx: UpdateTx) => T | Promise<T>): Promise<T> {
  if (!USE_SUPABASE) {
    // Local file: one process, so a simple queue makes read-change-write atomic.
    const run = localQueue.then(async () => {
      let write = true;
      const db = await readDb();
      const result = await mutate(db, { noWrite: () => { write = false; } });
      if (write) await kvSet(MAIN_KEY, db);
      return result;
    });
    localQueue = run.catch(() => undefined);
    return run;
  }

  for (let attempt = 1; ; attempt++) {
    let current = await kvGetVersioned<Database>(MAIN_KEY);
    if (current.value === null) {
      await readDb(); // creates the starter database the first time
      current = await kvGetVersioned<Database>(MAIN_KEY);
      if (current.value === null) throw new Error("Database could not be created.");
    }
    let write = true;
    const db = migrate(current.value);
    const result = await mutate(db, { noWrite: () => { write = false; } });
    if (!write) return result;
    if (await kvCompareAndSet(MAIN_KEY, db, current.version)) return result;
    if (attempt >= MAX_UPDATE_ATTEMPTS) throw new ConcurrentUpdateError();
    await new Promise((r) => setTimeout(r, 30 * attempt + Math.random() * 70));
  }
}

export function addActivity(
  db: Database,
  actor: string,
  action: string,
  entity: string,
  detail: string
): void {
  db.activityLogs.unshift({
    id: generateId("act"),
    actor,
    action,
    entity,
    detail,
    createdAt: new Date().toISOString(),
  });
  if (db.activityLogs.length > 100) {
    db.activityLogs = db.activityLogs.slice(0, 100);
  }
}

/** Focused data loader for the homepage so it never queries unused inner-page SQL tables. */
export const getHomePageData = cache(async () => {
  const [db, sqlVehicles, sqlFeedbacks] = await Promise.all([
    readDbCached(),
    sqlListVehicles(),
    sqlListFeedbacks(),
  ]);
  const vehicles = mergeSqlVehicles(sqlVehicles, db.vehicles) ?? db.vehicles;
  const rawTestimonials = sqlFeedbacks ?? db.testimonials;
  const publicTestimonials = rawTestimonials
    .filter((t) => t.status === "Approved" && t.published)
    .map(({ email: _email, ...rest }) => {
      void _email;
      return rest;
    });

  return {
    settings: db.settings,
    homepageSections: [...db.homepageSections].sort((a, b) => a.order - b.order),
    navigation: [...db.navigation].filter((n) => n.visible).sort((a, b) => a.order - b.order),
    vehicles: [...vehicles].filter((v) => v.active && !v.archived).sort((a, b) => a.order - b.order),
    testimonials: publicTestimonials,
  };
});

export const getPublicData = cache(async () => {
  const [db, sqlVehicles, sqlGallery, sqlServices, sqlDestinations, sqlTourismCards, sqlFeedbacks, sqlTourismPage, sqlFaqs, sqlRentCarPage, sqlEventsPage] = await Promise.all([

    readDbCached(),
    sqlListVehicles(),
    sqlListGallery(),
    sqlListServices(),
    sqlListDestinations(),
    sqlListTourismCards(),
    sqlListFeedbacks(),
    sqlGetTourismPage(),
    sqlListFaqs(),
    sqlGetRentCarPage(),
    sqlGetEventsPage(),
  ]);
  const vehicles = mergeSqlVehicles(sqlVehicles, db.vehicles) ?? db.vehicles;
  const gallery = sqlGallery ?? db.gallery;
  const services =
    mergeSqlServices(sqlServices, db.siteContent.published.services) ??
    db.siteContent.published.services;
  const destinations =
    mergeSqlDestinations(sqlDestinations, db.siteContent.published.destinations) ??
    db.siteContent.published.destinations;
  const tourismCards = sqlTourismCards ?? db.tourismCards ?? [];
  const faqs = sqlFaqs ?? db.faqs;
  const eventsPage = sqlEventsPage ?? mergeEventsPage(db.eventsPage as unknown as Record<string, unknown> | undefined);
  const rentCarPage = sqlRentCarPage ?? mergeRentCarPage(db.rentCarPage as unknown as Record<string, unknown> | undefined);
  const tourismPage = sqlTourismPage ?? mergeTourismPage(db.tourismPage as unknown as Record<string, unknown> | undefined);
  const rawTestimonials = sqlFeedbacks ?? db.testimonials;
  // Strip visitor email addresses before exposing testimonials publicly
  const publicTestimonials = rawTestimonials
    .filter((t) => t.status === "Approved" && t.published)
    .map(({ email: _email, ...rest }) => {
      void _email;
      return rest;
    });

  return {
    settings: db.settings,
    hero: db.hero,
    homepageSections: [...db.homepageSections].sort((a, b) => a.order - b.order),
    services,
    destinations,
    tourismCards: [...tourismCards].sort((a, b) => a.order - b.order),
    whyChooseUs: [...db.whyChooseUs].sort((a, b) => a.order - b.order),
    navigation: [...db.navigation].filter((n) => n.visible).sort((a, b) => a.order - b.order),
    vehicles: [...vehicles].filter((v) => v.active && !v.archived).sort((a, b) => a.order - b.order),
    tourismPage,
    rentCarPage,
    eventsPage,
    faqs: [...faqs].filter((f) => f.visible).sort((a, b) => a.order - b.order),
    testimonials: publicTestimonials,
    gallery: [...gallery].filter((g) => g.visible).sort((a, b) => a.order - b.order),
    seo: db.seo,
  };
});
