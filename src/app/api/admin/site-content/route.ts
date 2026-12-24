import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/auth";
import { addActivity, readDb, writeDb } from "@/lib/store";
import { cleanupRemovedUploads, collectMediaNames } from "@/lib/media";
import {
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

const unauthorized = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });

export async function GET() {
  if (!(await getAdminSession())) return unauthorized();
  const db = await readDb();
  const [sqlServices, sqlDestinations, sqlExplore, sqlAbout] = await Promise.all([
    sqlListServices(),
    sqlListDestinations(),
    sqlGetExploreSection(),
    sqlGetAboutSection(),
  ]);
  if (sqlServices !== null) db.siteContent.published.services = sqlServices;
  if (sqlDestinations !== null) db.siteContent.published.destinations = sqlDestinations;
  if (sqlAbout !== null) db.siteContent.published.aboutPage = sqlAbout;
  if (sqlExplore !== null && db.siteContent.published.home) {
    db.siteContent.published.home.exploreHeading = sqlExplore.heading;
    db.siteContent.published.home.exploreViewAllLabel = sqlExplore.viewAllLabel;
  }
  return NextResponse.json({ siteContent: db.siteContent });
}

/** Save the draft. Nothing the public sees changes until "publish". */
export async function PUT(request: Request) {
  const session = await getAdminSession();
  if (!session) return unauthorized();

  const parsed = siteContentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return NextResponse.json({ error: `${issue.path.join(".")}: ${issue.message}` }, { status: 400 });
  }

  const db = await readDb();
  const beforeMedia = collectMediaNames(db);
  db.siteContent.draft = parsed.data as typeof db.siteContent.published;
  addActivity(db, session.name, "Draft Saved", "Site Content", "Saved unpublished page-content draft.");
  await writeDb(db);
  await cleanupRemovedUploads(beforeMedia, db);
  return NextResponse.json({ siteContent: db.siteContent });
}

/** action: publish | discard | rollback | preview-on | preview-off */
export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return unauthorized();

  const { action } = (await request.json().catch(() => ({}))) as { action?: string };
  const db = await readDb();
  const beforeMedia = collectMediaNames(db);
  const state = db.siteContent;

  switch (action) {
    case "publish":
      if (!state.draft) return NextResponse.json({ error: "No draft to publish." }, { status: 400 });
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
      if (!state.previous) return NextResponse.json({ error: "No previous version." }, { status: 400 });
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
      const res = NextResponse.json({ siteContent: state });
      res.cookies.set(PREVIEW_COOKIE, action === "preview-on" ? "1" : "", {
        httpOnly: true, sameSite: "lax", path: "/", maxAge: action === "preview-on" ? 60 * 60 * 8 : 0,
      });
      return res;
    }
    default:
      return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  }
  await writeDb(db);
  await cleanupRemovedUploads(beforeMedia, db);
  revalidatePath("/");
  revalidatePath("/destinations");
  revalidatePath("/destinations/[slug]", "page");
  revalidatePath("/services/[slug]", "page");
  revalidatePath("/tourism");
  revalidatePath("/about");
  return NextResponse.json({ siteContent: state });
}
