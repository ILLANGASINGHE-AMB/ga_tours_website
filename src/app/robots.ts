import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";
import { readDbCached } from "@/lib/store";

export const revalidate = 300;

export default async function robots(): Promise<MetadataRoute.Robots> {
  const db = await readDbCached();
  // Never advertise the admin URL in robots.txt — keep only generic API and internal paths disallowed
  const configured = (db.settings.robotsDisallowPaths || []).filter(
    (p) => !/^\/admin\b/i.test(p)
  );
  const baseDisallow = configured.length ? configured : ["/api/"];
  const disallow = [...new Set([...baseDisallow, "/nic/", "/freight-scroll"])];

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/api/media/"],
        disallow,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
