import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { draftMode } from "next/headers";
import { ADMIN_RESPONSE_HEADERS, getAdminSession } from "@/lib/auth";
import { checkRateLimit, clientIp, rateLimitHeaders } from "@/lib/rateLimit";
import { addActivity, readDb, writeDb } from "@/lib/store";
import { cleanupRemovedUploads, collectMediaNames } from "@/lib/media";
import { PREVIEW_COOKIE, siteConfigSchema } from "@/lib/siteConfig";

export const dynamic = "force-dynamic";

const unauthorized = () =>
  NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: ADMIN_RESPONSE_HEADERS });

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) return unauthorized();
  const limit = checkRateLimit("admin_cfg_get", `${clientIp(request)}|${session.userId}`, {
    limit: 120,
    windowMs: 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests." },
      { status: 429, headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  }
  return NextResponse.json(
    { siteConfig: (await readDb()).siteConfig },
    { headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
  );
}

/** Save the draft. Nothing the public sees changes until "publish". */
export async function PUT(request: Request) {
  const session = await getAdminSession();
  if (!session) return unauthorized();
  const limit = checkRateLimit("admin_cfg_put", `${clientIp(request)}|${session.userId}`, {
    limit: 60,
    windowMs: 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many save requests." },
      { status: 429, headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  }

  const parsed = siteConfigSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return NextResponse.json(
      { error: `${issue.path.join(".")}: ${issue.message}` },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const db = await readDb();
  const beforeMedia = collectMediaNames(db);
  db.siteConfig.draft = parsed.data;
  addActivity(db, session.name, "Draft Saved", "Appearance", "Saved unpublished appearance draft.");
  await writeDb(db);
  await cleanupRemovedUploads(beforeMedia, db);
  return NextResponse.json(
    { siteConfig: db.siteConfig },
    { headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
  );
}

/** action: publish | discard | rollback | preview-on | preview-off */
export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return unauthorized();
  const limit = checkRateLimit("admin_cfg_post", `${clientIp(request)}|${session.userId}`, {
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
  const state = db.siteConfig;
  const res = NextResponse.json({ siteConfig: state }, { headers: ADMIN_RESPONSE_HEADERS });

  switch (action) {
    case "publish":
      if (!state.draft) return NextResponse.json({ error: "No draft to publish." }, { status: 400, headers: ADMIN_RESPONSE_HEADERS });
      state.previous = state.published;
      state.published = state.draft;
      state.draft = null;
      state.publishedAt = new Date().toISOString();
      addActivity(db, session.name, "Published", "Appearance", "Published appearance changes live.");
      break;
    case "discard":
      state.draft = null;
      addActivity(db, session.name, "Draft Discarded", "Appearance", "Discarded unpublished draft.");
      break;
    case "rollback":
      if (!state.previous) return NextResponse.json({ error: "No previous version." }, { status: 400, headers: ADMIN_RESPONSE_HEADERS });
      [state.published, state.previous] = [state.previous, state.published];
      state.publishedAt = new Date().toISOString();
      addActivity(db, session.name, "Rolled Back", "Appearance", "Restored previous published appearance.");
      break;
    case "preview-on":
    case "preview-off": {
      const dm = await draftMode();
      if (action === "preview-on") dm.enable();
      else dm.disable();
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
  return NextResponse.json({ siteConfig: state }, { headers: ADMIN_RESPONSE_HEADERS });
}
