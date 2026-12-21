import fs from "fs";
import path from "path";
import { createSeedDatabase } from "@/lib/seed";
import type { Database, ServiceSlug } from "@/types/cms";
import { generateId } from "@/lib/utils";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "db.json");
export const PRIVATE_DOCS_DIR = path.join(process.cwd(), "storage", "private-documents");

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(PRIVATE_DOCS_DIR)) {
    fs.mkdirSync(PRIVATE_DOCS_DIR, { recursive: true });
  }
}

export function readDb(): Database {
  ensureDirs();
  if (!fs.existsSync(DB_PATH)) {
    const seed = createSeedDatabase();
    writeDb(seed);
    return seed;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, "utf8");
    return JSON.parse(raw) as Database;
  } catch {
    const seed = createSeedDatabase();
    writeDb(seed);
    return seed;
  }
}

export function writeDb(db: Database): void {
  ensureDirs();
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

export function generateBookingReference(db: Database, service: ServiceSlug): string {
  const prefix =
    service === "rent-a-car" ? "VR" : service === "tourism" ? "TR" : "EV";
  const year = new Date().getFullYear();
  const count = db.bookings.length + 1;
  return `${prefix}-${year}-${String(count).padStart(3, "0")}`;
}

export function getPublicData() {
  const db = readDb();
  return {
    settings: db.settings,
    hero: db.hero,
    homepageSections: [...db.homepageSections].sort((a, b) => a.order - b.order),
    services: db.services,
    whyChooseUs: [...db.whyChooseUs].sort((a, b) => a.order - b.order),
    navigation: [...db.navigation].filter((n) => n.visible).sort((a, b) => a.order - b.order),
    vehicles: [...db.vehicles].filter((v) => v.active && !v.archived).sort((a, b) => a.order - b.order),
    faqs: [...db.faqs].filter((f) => f.visible).sort((a, b) => a.order - b.order),
    testimonials: db.testimonials.filter((t) => t.status === "Approved" && t.published),
    gallery: [...db.gallery].filter((g) => g.visible).sort((a, b) => a.order - b.order),
    seo: db.seo,
  };
}
