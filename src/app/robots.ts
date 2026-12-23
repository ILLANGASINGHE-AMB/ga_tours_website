import type { MetadataRoute } from "next";
import { readDbCached } from "@/lib/store";

export const dynamic = "force-dynamic";

const SITE_URL = "https://www.gatoursandrentacar.com";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const db = await readDbCached();
  const disallow = db.settings.robotsDisallowPaths?.length
    ? db.settings.robotsDisallowPaths
    : ["/admin", "/api/"];

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
