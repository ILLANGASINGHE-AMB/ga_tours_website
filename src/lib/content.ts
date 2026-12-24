import { cache } from "react";
import { cookies } from "next/headers";
import { getAdminSession } from "@/lib/auth";
import { readDbCached } from "@/lib/store";
import { PREVIEW_COOKIE } from "@/lib/siteConfig";
import {
  mergeSqlDestinations,
  mergeSqlServices,
  sqlGetAboutSection,
  sqlGetExploreSection,
  sqlListDestinations,
  sqlListServices,
} from "@/lib/sqlCatalog";
import type { SiteContent } from "@/types/cms";

async function overlaySqlTables(content: SiteContent): Promise<SiteContent> {
  const [sqlServices, sqlDestinations, sqlExplore, sqlAbout] = await Promise.all([
    sqlListServices(),
    sqlListDestinations(),
    sqlGetExploreSection(),
    sqlGetAboutSection(),
  ]);
  const mergedServices = mergeSqlServices(sqlServices, content.services);
  const mergedDestinations = mergeSqlDestinations(sqlDestinations, content.destinations);
  return {
    ...content,
    services: mergedServices ?? content.services,
    destinations: mergedDestinations ?? content.destinations,
    aboutPage: sqlAbout ?? content.aboutPage,
    home: sqlExplore
      ? {
          ...content.home,
          exploreHeading: sqlExplore.heading,
          exploreViewAllLabel: sqlExplore.viewAllLabel,
        }
      : content.home,
  };
}

/** Live content for visitors (also used where there is no request, e.g. static params and the sitemap). */
export const getPublishedContent = cache(async (): Promise<SiteContent> => {
  const published = (await readDbCached()).siteContent.published;
  return overlaySqlTables(published);
});

/** Visitors get the published version; a signed-in admin with preview switched on gets the draft. */
export const getSiteContent = cache(async (): Promise<SiteContent> => {
  const state = (await readDbCached()).siteContent;
  if (state.draft) {
    const wants = (await cookies()).get(PREVIEW_COOKIE)?.value === "1";
    if (wants && (await getAdminSession())) return overlaySqlTables(state.draft);
  }
  return overlaySqlTables(state.published);
});
