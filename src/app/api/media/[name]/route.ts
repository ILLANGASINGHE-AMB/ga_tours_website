import { NextResponse } from "next/server";
import { MIME_BY_EXT, readUpload } from "@/lib/media";
import { checkRateLimit, clientIp, rateLimitHeaders } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

/** Local-development photos only. With Supabase, photos are served straight from Supabase Storage. */
export async function GET(request: Request, ctx: { params: Promise<{ name: string }> }) {
  const limit = checkRateLimit("media_get", clientIp(request), {
    limit: 120,
    windowMs: 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests." },
      { status: 429, headers: rateLimitHeaders(limit) }
    );
  }

  const { name } = await ctx.params;
  const data = readUpload(name);
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return new NextResponse(new Uint8Array(data), {
    headers: {
      ...rateLimitHeaders(limit),
      "Content-Type": MIME_BY_EXT[name.split(".").pop() as string],
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
