import type { MetadataRoute } from "next";
import { readDbCached } from "@/lib/store";

export const dynamic = "force-dynamic";

const SITE_URL = "https://www.gatoursandrentacar.com";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const db = await readDbCached();
  // Never advertise the admin URL in robots.txt — keep only generic API paths disallowed
  const configured = (db.settings.robotsDisallowPaths || []).filter(
    (p) => !/^\/admin\b/i.test(p)
  );
  const baseDisallow = configured.length ? configured : ["/api/"];
  const disallow = [...new Set([...baseDisallow, "/nic/"])];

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
