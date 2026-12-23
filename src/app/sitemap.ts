import type { MetadataRoute } from "next";
import { getPublishedContent } from "@/lib/content";
import { readDbCached } from "@/lib/store";

export const dynamic = "force-dynamic";

const SITE_URL = "https://www.gatoursandrentacar.com";

function normalizeUrl(raw: string): string {
  try {
    const u = new URL(raw, SITE_URL);
    return `${SITE_URL}${u.pathname === "/" ? "/" : u.pathname.replace(/\/+$/, "")}`;
  } catch {
    const path = raw.startsWith("/") ? raw : `/${raw}`;
    return `${SITE_URL}${path === "/" ? "/" : path.replace(/\/+$/, "")}`;
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = await readDbCached();
  const content = await getPublishedContent();
  const now = new Date();
  const entries = new Map<string, MetadataRoute.Sitemap[number]>();

  const add = (pathOrUrl: string, priority: number, changeFrequency: "weekly" | "monthly") => {
    const url = normalizeUrl(pathOrUrl);
    if (!entries.has(url)) {
      entries.set(url, { url, lastModified: now, changeFrequency, priority });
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

  // Indexable CMS SEO entries (normalized to canonical www.gatoursandrentacar.com)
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

  // Active vehicle detail pages
  for (const v of db.vehicles) {
    if (v.active && !v.archived) {
      add(`/${v.service}/${v.slug}`, 0.8, "monthly");
    }
  }

  // Legal pages
  add("/privacy-policy", 0.3, "monthly");
  add("/terms", 0.3, "monthly");

  return Array.from(entries.values());
}
