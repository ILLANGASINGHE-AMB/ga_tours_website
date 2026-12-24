import { NextResponse } from "next/server";
import {
  NIC_MIME_BY_EXT,
  readLocalRentalDoc,
  verifyLocalRentalDocSignature,
} from "@/lib/rentalDocs";
import { checkRateLimit, clientIp, rateLimitHeaders } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

/**
 * Local-development signed viewer for private NIC verification photos.
 * In production with Supabase, links point directly to Supabase Storage signed URLs.
 */
export async function GET(
  request: Request,
  ctx: { params: Promise<{ name: string }> }
) {
  const limit = checkRateLimit("rental_doc_get", clientIp(request), {
    limit: 60,
    windowMs: 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests." },
      { status: 429, headers: rateLimitHeaders(limit) }
    );
  }

  const { name } = await ctx.params;
  const { searchParams } = new URL(request.url);
  const exp = searchParams.get("exp");
  const sig = searchParams.get("sig");

  if (!verifyLocalRentalDocSignature(name, exp, sig)) {
    return NextResponse.json(
      { error: "Invalid or expired document link." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  const data = readLocalRentalDoc(name);
  if (!data) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  const ext = name.endsWith(".png") ? "png" : "jpg";
  return new NextResponse(new Uint8Array(data), {
    headers: {
      ...rateLimitHeaders(limit),
      "Content-Type": NIC_MIME_BY_EXT[ext],
      "Cache-Control": "private, no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
