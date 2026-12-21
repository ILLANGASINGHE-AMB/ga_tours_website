import type { MetadataRoute } from "next";
import { readDb } from "@/lib/store";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const db = readDb();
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
