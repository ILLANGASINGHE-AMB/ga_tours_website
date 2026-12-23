import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { saveUpload } from "@/lib/media";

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
