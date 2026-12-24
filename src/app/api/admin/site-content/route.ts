import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { draftMode } from "next/headers";
import { ADMIN_RESPONSE_HEADERS, getAdminSession } from "@/lib/auth";
import { checkRateLimit, clientIp, rateLimitHeaders } from "@/lib/rateLimit";
import { addActivity, readDb, writeDb } from "@/lib/store";
import { cleanupRemovedUploads, collectMediaNames } from "@/lib/media";
import {
  mergeSqlDestinations,
  mergeSqlServices,
  sqlGetAboutSection,
  sqlGetExploreSection,
  sqlListDestinations,
  sqlListServices,
  sqlSaveAboutSection,
  sqlSaveExploreSection,
  sqlSyncDestinations,
  sqlSyncServices,
} from "@/lib/sqlCatalog";
import { PREVIEW_COOKIE } from "@/lib/siteConfig";
import { siteContentSchema } from "@/lib/siteContent";

export const dynamic = "force-dynamic";

const unauthorized = () =>
  NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: ADMIN_RESPONSE_HEADERS });

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) return unauthorized();
  const limit = checkRateLimit("admin_content_get", `${clientIp(request)}|${session.userId}`, {
    limit: 120,
    windowMs: 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests." },
      { status: 429, headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  }
  const db = await readDb();
  const [sqlServices, sqlDestinations, sqlExplore, sqlAbout] = await Promise.all([
    sqlListServices(),
    sqlListDestinations(),
    sqlGetExploreSection(),
    sqlGetAboutSection(),
  ]);
  const mergedServices = mergeSqlServices(sqlServices, db.siteContent.published.services);
  if (mergedServices !== null) db.siteContent.published.services = mergedServices;
  const mergedDestinations = mergeSqlDestinations(sqlDestinations, db.siteContent.published.destinations);
  if (mergedDestinations !== null) db.siteContent.published.destinations = mergedDestinations;
  if (sqlAbout !== null) db.siteContent.published.aboutPage = sqlAbout;
  if (sqlExplore !== null && db.siteContent.published.home) {
    db.siteContent.published.home.exploreHeading = sqlExplore.heading;
    db.siteContent.published.home.exploreViewAllLabel = sqlExplore.viewAllLabel;
  }
  return NextResponse.json(
    { siteContent: db.siteContent },
    { headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
  );
}

/** Save the draft. Nothing the public sees changes until "publish". */
export async function PUT(request: Request) {
  const session = await getAdminSession();
  if (!session) return unauthorized();
  const limit = checkRateLimit("admin_content_put", `${clientIp(request)}|${session.userId}`, {
    limit: 60,
    windowMs: 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many save requests." },
      { status: 429, headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  }

  const parsed = siteContentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return NextResponse.json(
      { error: `${issue.path.join(".")}: ${issue.message}` },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const db = await readDb();
  const beforeMedia = collectMediaNames(db);
  db.siteContent.draft = parsed.data as typeof db.siteContent.published;
  addActivity(db, session.name, "Draft Saved", "Site Content", "Saved unpublished page-content draft.");
  await writeDb(db);
  await cleanupRemovedUploads(beforeMedia, db);
  return NextResponse.json(
    { siteContent: db.siteContent },
    { headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
  );
}

/** action: publish | discard | rollback | preview-on | preview-off */
export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return unauthorized();
  const limit = checkRateLimit("admin_content_post", `${clientIp(request)}|${session.userId}`, {
    limit: 40,
    windowMs: 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests." },
      { status: 429, headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  }

  const { action } = (await request.json().catch(() => ({}))) as { action?: string };
  const db = await readDb();
  const beforeMedia = collectMediaNames(db);
  const state = db.siteContent;

  switch (action) {
    case "publish":
      if (!state.draft) return NextResponse.json({ error: "No draft to publish." }, { status: 400, headers: ADMIN_RESPONSE_HEADERS });
      state.previous = state.published;
      state.published = state.draft;
      state.draft = null;
      state.publishedAt = new Date().toISOString();
      db.services = state.published.services;
      await Promise.all([
        sqlSyncServices(state.published.services),
        sqlSyncDestinations(state.published.destinations),
        sqlSaveExploreSection({
          heading: state.published.home.exploreHeading,
          viewAllLabel: state.published.home.exploreViewAllLabel,
        }),
        sqlSaveAboutSection(state.published.aboutPage),
      ]);
      addActivity(db, session.name, "Published", "Site Content", "Published page-content changes live.");
      break;
    case "discard":
      state.draft = null;
      addActivity(db, session.name, "Draft Discarded", "Site Content", "Discarded unpublished page-content draft.");
      break;
    case "rollback":
      if (!state.previous) return NextResponse.json({ error: "No previous version." }, { status: 400, headers: ADMIN_RESPONSE_HEADERS });
      [state.published, state.previous] = [state.previous, state.published];
      state.publishedAt = new Date().toISOString();
      db.services = state.published.services;
      await Promise.all([
        sqlSyncServices(state.published.services),
        sqlSyncDestinations(state.published.destinations),
        sqlSaveExploreSection({
          heading: state.published.home.exploreHeading,
          viewAllLabel: state.published.home.exploreViewAllLabel,
        }),
        sqlSaveAboutSection(state.published.aboutPage),
      ]);
      addActivity(db, session.name, "Rolled Back", "Site Content", "Restored previous published page content.");
      break;
    case "preview-on":
    case "preview-off": {
      const dm = await draftMode();
      if (action === "preview-on") dm.enable();
      else dm.disable();
      const res = NextResponse.json({ siteContent: state }, { headers: ADMIN_RESPONSE_HEADERS });
      res.cookies.set(PREVIEW_COOKIE, action === "preview-on" ? "1" : "", {
        httpOnly: true,
        sameSite: "strict",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: action === "preview-on" ? 60 * 60 * 8 : 0,
      });
      return res;
    }
    default:
      return NextResponse.json({ error: "Unknown action." }, { status: 400, headers: ADMIN_RESPONSE_HEADERS });
  }
  await writeDb(db);
  await cleanupRemovedUploads(beforeMedia, db);
  revalidatePath("/", "layout");
  revalidatePath("/destinations");
  revalidatePath("/destinations/[slug]", "page");
  revalidatePath("/services/[slug]", "page");
  revalidatePath("/gallery");
  revalidatePath("/gallery/[slug]", "page");
  revalidatePath("/tourism");
  revalidatePath("/about");
  revalidatePath("/sitemap.xml");
  return NextResponse.json({ siteContent: state }, { headers: ADMIN_RESPONSE_HEADERS });
}
