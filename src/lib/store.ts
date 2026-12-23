import fs from "fs";
import path from "path";
import os from "os";
import { createSeedDatabase } from "@/lib/seed";
import type { Database, ServiceSlug } from "@/types/cms";
import { generateId } from "@/lib/utils";
import { createDefaultSiteConfigState } from "@/lib/siteConfig";
import { DEFAULT_FREIGHT, DEFAULT_HERO, DEFAULT_MARQUEE, DEFAULT_NAV, DEFAULT_WHY, createDefaultSiteContentState } from "@/lib/siteContent";

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const BASE_WRITABLE_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), "ga-tours")
  : process.cwd();

const DATA_DIR = path.join(BASE_WRITABLE_DIR, "data");
const DB_PATH = path.join(DATA_DIR, "db.json");
export const UPLOADS_DIR = path.join(BASE_WRITABLE_DIR, "uploads");

// In-memory fallback so Server Component rendering never crashes on read-only hosts
let memoryDb: Database | null = null;

function ensureDirs(): boolean {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    return true;
  } catch {
    return false;
  }
}

export function readDb(): Database {
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, "utf8");
      const parsed = JSON.parse(raw) as Database;
      // Migrate databases created before siteConfig existed
      if (!parsed.siteConfig) parsed.siteConfig = createDefaultSiteConfigState();
      if (!parsed.siteContent) parsed.siteContent = createDefaultSiteContentState(parsed.services, parsed.settings);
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
        if (!v.nav) v.nav = structuredClone(DEFAULT_NAV);
      }
      memoryDb = parsed;
      return parsed;
    } catch {
      // Fall through to memory/seed
    }
  }

  if (memoryDb) {
    return memoryDb;
  }

  const seed = createSeedDatabase();
  memoryDb = seed;
  try {
    writeDb(seed);
  } catch {
    // Ignore write failures on read-only filesystems; keep serving in-memory seed
  }
  return seed;
}

export function writeDb(db: Database): void {
  memoryDb = db;
  if (!ensureDirs()) return;
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmpPath, DB_PATH);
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

export function getPublicData() {
  const db = readDb();
  return {
    settings: db.settings,
    hero: db.hero,
    homepageSections: [...db.homepageSections].sort((a, b) => a.order - b.order),
    services: db.siteContent.published.services,
    whyChooseUs: [...db.whyChooseUs].sort((a, b) => a.order - b.order),
    navigation: [...db.navigation].filter((n) => n.visible).sort((a, b) => a.order - b.order),
    vehicles: [...db.vehicles].filter((v) => v.active && !v.archived).sort((a, b) => a.order - b.order),
    faqs: [...db.faqs].filter((f) => f.visible).sort((a, b) => a.order - b.order),
    testimonials: db.testimonials.filter((t) => t.status === "Approved" && t.published),
    gallery: [...db.gallery].filter((g) => g.visible).sort((a, b) => a.order - b.order),
    seo: db.seo,
  };
}
