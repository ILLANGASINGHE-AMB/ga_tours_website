import type { MetadataRoute } from "next";
import { getPublishedContent } from "@/lib/content";
import { SITE_URL } from "@/lib/seo";
import { mergeSqlVehicles, sqlListVehicles } from "@/lib/sqlCatalog";
import { readDbCached } from "@/lib/store";

export const revalidate = 300;

/** Permanently redirected aliases or internal routes that must never appear in sitemap.xml. */
const EXCLUDED_SITEMAP_PATHS = new Set([
  "/book",
  "/about-us",
  "/contact-us",
  "/freight-scroll",
  "/admin",
]);

function normalizePath(raw: string): string {
  try {
    const u = new URL(raw, SITE_URL);
    return u.pathname === "/" ? "/" : u.pathname.replace(/\/+$/, "");
  } catch {
    const path = raw.startsWith("/") ? raw : `/${raw}`;
    return path === "/" ? "/" : path.replace(/\/+$/, "");
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [db, content, sqlVehicles] = await Promise.all([
    readDbCached(),
    getPublishedContent(),
    sqlListVehicles(),
  ]);
  const vehicles = mergeSqlVehicles(sqlVehicles, db.vehicles) ?? db.vehicles;
  const lastModRaw = db.siteContent?.publishedAt;
  const lastModified =
    lastModRaw && !Number.isNaN(Date.parse(lastModRaw))
      ? new Date(lastModRaw)
      : undefined;
  const nonIndexablePaths = new Set(
    db.seo
      .filter((s) => !s.indexable && (s.path || s.canonicalUrl))
      .map((s) => normalizePath(s.path || s.canonicalUrl))
  );
  const entries = new Map<string, MetadataRoute.Sitemap[number]>();

  const add = (pathOrUrl: string, priority: number, changeFrequency: "weekly" | "monthly") => {
    const normalizedPath = normalizePath(pathOrUrl);
    if (EXCLUDED_SITEMAP_PATHS.has(normalizedPath)) return;
    if (nonIndexablePaths.has(normalizedPath)) return;
    const url = `${SITE_URL}${normalizedPath}`;
    if (!entries.has(url)) {
      entries.set(url, {
        url,
        ...(lastModified ? { lastModified } : {}),
        changeFrequency,
        priority,
      });
    }
  };

  // Core Google Search Console & high-priority commercial pages
  add("/", 1.0, "weekly");
  add("/rent-a-car", 0.95, "weekly");
  add("/tourism", 0.95, "weekly");
  add("/wedding-and-events", 0.95, "weekly");
  add("/our-fleet", 0.9, "weekly");
  add("/destinations", 0.9, "weekly");
  add("/gallery", 0.85, "monthly");
  add("/about", 0.85, "monthly");
  add("/contact", 0.85, "monthly");
  add("/feedback", 0.75, "monthly");

  // Indexable CMS SEO entries (normalized & excluding redirected aliases)
  for (const s of db.seo) {
    if (!s.indexable) continue;
    add(s.path || s.canonicalUrl, s.path === "/" ? 1.0 : 0.8, s.path === "/" ? "weekly" : "monthly");
  }

  // Custom service pages
  for (const s of content.services) {
    if (s.href.startsWith("/services/")) {
      add(s.href, 0.85, "monthly");
    }
  }

  // Destination detail pages
  for (const d of content.destinations) {
    add(`/destinations/${d.slug}`, 0.75, "monthly");
  }

  // Gallery collection pages
  for (const m of content.moments) {
    add(`/gallery/${m.slug}`, 0.65, "monthly");
  }

  // Active vehicle detail pages (using live SQL catalog when available)
  for (const v of vehicles) {
    if (v.active && !v.archived) {
      add(`/${v.service}/${v.slug}`, 0.8, "monthly");
    }
  }

  // Legal pages
  add("/privacy-policy", 0.3, "monthly");
  add("/terms", 0.3, "monthly");

  return Array.from(entries.values());
}
