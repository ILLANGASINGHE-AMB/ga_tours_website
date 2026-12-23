import { NextResponse } from "next/server";
import { MIME_BY_EXT, readUpload } from "@/lib/media";

export const dynamic = "force-dynamic";

/** Local-development photos only. With Supabase, photos are served straight from Supabase Storage. */
export async function GET(_req: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  const data = readUpload(name);
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": MIME_BY_EXT[name.split(".").pop() as string],
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
