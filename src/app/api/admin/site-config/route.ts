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
  parseBaseRevision,
  readDb,
  revisionOf,
  updateDb,
} from "@/lib/store";
import { cleanupRemovedUploads, collectMediaNames } from "@/lib/media";
import { PREVIEW_COOKIE, siteConfigSchema } from "@/lib/siteConfig";

export const dynamic = "force-dynamic";

const REV_KEY = "siteConfig";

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
  const db = await readDb();
  return NextResponse.json(
    { siteConfig: db.siteConfig, revision: revisionOf(db, REV_KEY) },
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

  const base = parseBaseRevision(request.headers.get(BASE_REVISION_HEADER));
  const saved = await updateDb((db, tx) => {
    if (base !== null && revisionOf(db, REV_KEY) !== base) {
      tx.noWrite();
      return null;
    }
    const beforeMedia = collectMediaNames(db);
    db.siteConfig.draft = parsed.data;
    bumpRevision(db, REV_KEY);
    addActivity(db, session.name, "Draft Saved", "Appearance", "Saved unpublished appearance draft.");
    return { db, beforeMedia };
  });
  if (!saved) return conflict();
  const { db, beforeMedia } = saved;
  await cleanupRemovedUploads(beforeMedia, db);
  return NextResponse.json(
    { siteConfig: db.siteConfig, revision: revisionOf(db, REV_KEY) },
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

  if (action === "preview-on" || action === "preview-off") {
    const dm = await draftMode();
    if (action === "preview-on") dm.enable();
    else dm.disable();
    const db = await readDb();
    const res = NextResponse.json(
      { siteConfig: db.siteConfig, revision: revisionOf(db, REV_KEY) },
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

  // Atomic: publish/rollback decisions are made on the latest saved state, not a stale copy.
  const base = parseBaseRevision(request.headers.get(BASE_REVISION_HEADER));
  const outcome = await updateDb((db, tx) => {
    // Never publish or discard a draft this admin has not seen.
    if (base !== null && revisionOf(db, REV_KEY) !== base) {
      tx.noWrite();
      return { conflict: true } as const;
    }
    const beforeMedia = collectMediaNames(db);
    const state = db.siteConfig;
    if (action === "publish") {
      if (!state.draft) {
        tx.noWrite();
        return { error: "No draft to publish." } as const;
      }
      state.previous = state.published;
      state.published = state.draft;
      state.draft = null;
      state.publishedAt = new Date().toISOString();
      addActivity(db, session.name, "Published", "Appearance", "Published appearance changes live.");
    } else if (action === "discard") {
      state.draft = null;
      addActivity(db, session.name, "Draft Discarded", "Appearance", "Discarded unpublished draft.");
    } else {
      if (!state.previous) {
        tx.noWrite();
        return { error: "No previous version." } as const;
      }
      [state.published, state.previous] = [state.previous, state.published];
      state.publishedAt = new Date().toISOString();
      addActivity(db, session.name, "Rolled Back", "Appearance", "Restored previous published appearance.");
    }
    bumpRevision(db, REV_KEY);
    return { db, beforeMedia } as const;
  });
  if ("conflict" in outcome) return conflict();
  if ("error" in outcome) {
    return NextResponse.json({ error: outcome.error }, { status: 400, headers: ADMIN_RESPONSE_HEADERS });
  }
  await cleanupRemovedUploads(outcome.beforeMedia, outcome.db);
  revalidatePath("/", "layout");
  return NextResponse.json(
    { siteConfig: outcome.db.siteConfig, revision: revisionOf(outcome.db, REV_KEY) },
    { headers: ADMIN_RESPONSE_HEADERS }
  );
}
