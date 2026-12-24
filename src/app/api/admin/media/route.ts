import { NextResponse } from "next/server";
import { ADMIN_RESPONSE_HEADERS, getAdminSession } from "@/lib/auth";
import { MAX_UPLOAD_BYTES, collectMediaNames, deleteUploads, extractMediaName, saveUpload } from "@/lib/media";
import { checkRateLimit, clientIp, rateLimitHeaders } from "@/lib/rateLimit";
import { readDb } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: ADMIN_RESPONSE_HEADERS });
  }

  const limit = checkRateLimit("admin_media_upload", `${clientIp(request)}|${session.userId}`, {
    limit: 30,
    windowMs: 5 * 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Upload rate limit reached. Please wait a moment." },
      { status: 429, headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  }

  try {
    const form = await request.formData();
    const files = form.getAll("files").filter((f): f is File => f instanceof File);
    if (files.length === 0) {
      return NextResponse.json({ error: "No files received." }, { status: 400, headers: ADMIN_RESPONSE_HEADERS });
    }
    if (files.length > 10) {
      return NextResponse.json({ error: "Max 10 files at a time." }, { status: 400, headers: ADMIN_RESPONSE_HEADERS });
    }
    for (const f of files) {
      if (f.size > MAX_UPLOAD_BYTES) {
        return NextResponse.json(
          { error: "Each image must be 8 MB or smaller." },
          { status: 413, headers: ADMIN_RESPONSE_HEADERS }
        );
      }
    }
    const urls = [];
    for (const f of files) urls.push(await saveUpload(Buffer.from(await f.arrayBuffer())));
    return NextResponse.json({ urls }, { headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } });
  } catch (e) {
    const msg = e instanceof Error && /Only JPG|larger than 8 MB/i.test(e.message) ? e.message : "Upload failed.";
    return NextResponse.json({ error: msg }, { status: 400, headers: ADMIN_RESPONSE_HEADERS });
  }
}

/** Delete one or more unreferenced upload URLs (e.g. cancelled uploads). Still-referenced files are skipped. */
export async function DELETE(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: ADMIN_RESPONSE_HEADERS });
  }

  const limit = checkRateLimit("admin_media_delete", `${clientIp(request)}|${session.userId}`, {
    limit: 40,
    windowMs: 5 * 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many delete requests. Please wait a moment." },
      { status: 429, headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) as { url?: string; urls?: string[] };
    const requested = [...(body.urls ?? []), ...(body.url ? [body.url] : [])].slice(0, 50);
    const names = [...new Set(requested.map(extractMediaName).filter((n): n is string => Boolean(n)))];
    if (names.length === 0) {
      return NextResponse.json(
        { error: "No valid upload URLs provided." },
        { status: 400, headers: ADMIN_RESPONSE_HEADERS }
      );
    }
    const referenced = collectMediaNames(await readDb());
    const safeToDelete = names.filter((n) => !referenced.has(n));
    const deleted = await deleteUploads(safeToDelete);
    return NextResponse.json(
      { deleted, skipped: names.filter((n) => referenced.has(n)) },
      { headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  } catch {
    return NextResponse.json({ error: "Delete failed." }, { status: 400, headers: ADMIN_RESPONSE_HEADERS });
  }
}
