import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { collectMediaNames, deleteUploads, extractMediaName, saveUpload } from "@/lib/media";
import { readDb } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const form = await request.formData();
    const files = form.getAll("files").filter((f): f is File => f instanceof File);
    if (files.length === 0) return NextResponse.json({ error: "No files received." }, { status: 400 });
    if (files.length > 10) return NextResponse.json({ error: "Max 10 files at a time." }, { status: 400 });
    const urls = [];
    for (const f of files) urls.push(await saveUpload(Buffer.from(await f.arrayBuffer())));
    return NextResponse.json({ urls });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Upload failed." }, { status: 400 });
  }
}

/** Delete one or more unreferenced upload URLs (e.g. cancelled uploads). Still-referenced files are skipped. */
export async function DELETE(request: Request) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = (await request.json().catch(() => ({}))) as { url?: string; urls?: string[] };
    const requested = [...(body.urls ?? []), ...(body.url ? [body.url] : [])];
    const names = [...new Set(requested.map(extractMediaName).filter((n): n is string => Boolean(n)))];
    if (names.length === 0) {
      return NextResponse.json({ error: "No valid upload URLs provided." }, { status: 400 });
    }
    const referenced = collectMediaNames(await readDb());
    const safeToDelete = names.filter((n) => !referenced.has(n));
    const deleted = await deleteUploads(safeToDelete);
    return NextResponse.json({ deleted, skipped: names.filter((n) => referenced.has(n)) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Delete failed." }, { status: 400 });
  }
}
