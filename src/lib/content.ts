import { cookies } from "next/headers";
import { getAdminSession } from "@/lib/auth";
import { readDbCached } from "@/lib/store";
import { PREVIEW_COOKIE } from "@/lib/siteConfig";
import type { SiteContent } from "@/types/cms";

/** Live content for visitors (also used where there is no request, e.g. static params and the sitemap). */
export async function getPublishedContent(): Promise<SiteContent> {
  return (await readDbCached()).siteContent.published;
}

/** Visitors get the published version; a signed-in admin with preview switched on gets the draft. */
export async function getSiteContent(): Promise<SiteContent> {
  const state = (await readDbCached()).siteContent;
  if (state.draft) {
    const wants = (await cookies()).get(PREVIEW_COOKIE)?.value === "1";
    if (wants && (await getAdminSession())) return state.draft;
  }
  return state.published;
}
