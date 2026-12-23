import type { MetadataRoute } from "next";
import { getPublishedContent } from "@/lib/content";
import { readDb } from "@/lib/store";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const db = readDb();
  const baseUrl = "https://gatours.lk";

  const staticEntries: MetadataRoute.Sitemap = db.seo
    .filter((s) => s.indexable)
    .map((s) => ({
      url: s.canonicalUrl || `${baseUrl}${s.path}`,
      lastModified: new Date(),
      changeFrequency: s.path === "/" ? "weekly" : "monthly",
      priority: s.path === "/" ? 1 : 0.8,
    }));

  const seenUrls = new Set(staticEntries.map((entry) => entry.url));
  for (const path of ["/destinations"]) {
    const url = `${baseUrl}${path}`;
    if (!seenUrls.has(url)) {
      staticEntries.push({
        url,
        lastModified: new Date(),
        changeFrequency: "monthly",
        priority: 0.8,
      });
    }
  }

  const destinationEntries: MetadataRoute.Sitemap = getPublishedContent().destinations.map((d) => ({
    url: `${baseUrl}/destinations/${d.slug}`,
    lastModified: new Date(),
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  const serviceEntries: MetadataRoute.Sitemap = getPublishedContent().services
    .filter((s) => s.href.startsWith("/services/"))
    .map((s) => ({ url: `${baseUrl}${s.href}`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.8 }));

  const vehicleEntries: MetadataRoute.Sitemap = db.vehicles
    .filter((v) => v.active && !v.archived)
    .map((v) => ({
      url: `${baseUrl}/${v.service}/${v.slug}`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.7,
    }));

  return [...staticEntries, ...serviceEntries, ...destinationEntries, ...vehicleEntries];
}
