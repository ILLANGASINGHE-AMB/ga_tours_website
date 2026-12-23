import type { MetadataRoute } from "next";
import { readDbCached } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const db = await readDbCached();
  const disallow = db.settings.robotsDisallowPaths?.length
    ? db.settings.robotsDisallowPaths
    : ["/admin", "/api/"];

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow,
    },
    sitemap: "https://gatours.lk/sitemap.xml",
  };
}
