import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { draftMode } from "next/headers";
import { ADMIN_RESPONSE_HEADERS, getAdminSession } from "@/lib/auth";
import { checkRateLimit, clientIp, rateLimitHeaders } from "@/lib/rateLimit";
import {
  BASE_REVISION_HEADER,
  SECTION_CONFLICT_MESSAGE,
  addActivity,
  bumpRevision,
  claimRevision,
  parseBaseRevision,
  readDb,
  revisionOf,
  updateDb,
} from "@/lib/store";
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

const REV_KEY = "siteContent";

const conflict = () =>
  NextResponse.json(
    { error: SECTION_CONFLICT_MESSAGE, conflict: true },
    { status: 409, headers: ADMIN_RESPONSE_HEADERS }
  );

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
    { siteContent: db.siteContent, revision: revisionOf(db, REV_KEY) },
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

  const base = parseBaseRevision(request.headers.get(BASE_REVISION_HEADER));
  const saved = await updateDb((db, tx) => {
    if (base !== null && revisionOf(db, REV_KEY) !== base) {
      tx.noWrite();
      return null;
    }
    const beforeMedia = collectMediaNames(db);
    db.siteContent.draft = parsed.data as typeof db.siteContent.published;
    bumpRevision(db, REV_KEY);
    addActivity(db, session.name, "Draft Saved", "Site Content", "Saved unpublished page-content draft.");
    return { db, beforeMedia };
  });
  if (!saved) return conflict();
  const { db, beforeMedia } = saved;
  await cleanupRemovedUploads(beforeMedia, db);
  return NextResponse.json(
    { siteContent: db.siteContent, revision: revisionOf(db, REV_KEY) },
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

  if (action === "preview-on" || action === "preview-off") {
    const dm = await draftMode();
    if (action === "preview-on") dm.enable();
    else dm.disable();
    const db = await readDb();
    const res = NextResponse.json(
      { siteContent: db.siteContent, revision: revisionOf(db, REV_KEY) },
      { headers: ADMIN_RESPONSE_HEADERS }
    );
    res.cookies.set(PREVIEW_COOKIE, action === "preview-on" ? "1" : "", {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: action === "preview-on" ? 60 * 60 * 8 : 0,
    });
    return res;
  }
  if (action !== "publish" && action !== "discard" && action !== "rollback") {
    return NextResponse.json({ error: "Unknown action." }, { status: 400, headers: ADMIN_RESPONSE_HEADERS });
  }

  // Claim first so a publish/rollback never acts on a draft this admin has not seen, and is refused
  // before any SQL table is written.
  if (!(await claimRevision(REV_KEY, parseBaseRevision(request.headers.get(BASE_REVISION_HEADER))))) {
    return conflict();
  }

  // Atomic: decisions are made on the latest saved state. The SQL syncs below replace each table with
  // the given state, so if this runs again after a conflict, the tables end up matching the saved data.
  const outcome = await updateDb(async (db, tx) => {
    const beforeMedia = collectMediaNames(db);
    const state = db.siteContent;
    if (action === "discard") {
      state.draft = null;
      addActivity(db, session.name, "Draft Discarded", "Site Content", "Discarded unpublished page-content draft.");
      return { db, beforeMedia } as const;
    }
    if (action === "publish") {
      if (!state.draft) {
        tx.noWrite();
        return { error: "No draft to publish." } as const;
      }
      state.previous = state.published;
      state.published = state.draft;
      state.draft = null;
    } else {
      if (!state.previous) {
        tx.noWrite();
        return { error: "No previous version." } as const;
      }
      [state.published, state.previous] = [state.previous, state.published];
    }
    state.publishedAt = new Date().toISOString();
    db.services = state.published.services;
    // The main admin sections that share this data must reload before their next save.
    bumpRevision(db, "services", "destinations", "exploreSection", "aboutSection");
    await Promise.all([
      sqlSyncServices(state.published.services),
      sqlSyncDestinations(state.published.destinations),
      sqlSaveExploreSection({
        heading: state.published.home.exploreHeading,
        viewAllLabel: state.published.home.exploreViewAllLabel,
      }),
      sqlSaveAboutSection(state.published.aboutPage),
    ]);
    if (action === "publish") {
      addActivity(db, session.name, "Published", "Site Content", "Published page-content changes live.");
    } else {
      addActivity(db, session.name, "Rolled Back", "Site Content", "Restored previous published page content.");
    }
    return { db, beforeMedia } as const;
  });
  if ("error" in outcome) {
    const current = await readDb();
    return NextResponse.json(
      { error: outcome.error, revision: revisionOf(current, REV_KEY) },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
  const { db, beforeMedia } = outcome;
  const state = db.siteContent;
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
  return NextResponse.json(
    { siteContent: state, revision: revisionOf(db, REV_KEY) },
    { headers: ADMIN_RESPONSE_HEADERS }
  );
}
