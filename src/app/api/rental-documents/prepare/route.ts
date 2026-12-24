import { NextResponse } from "next/server";
import { USE_SUPABASE } from "@/lib/backend";
import { createSupabaseUploadSlot } from "@/lib/rentalDocs";
import { checkRateLimit, clientIp, rateLimitHeaders } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet",
};

function normalizeExt(raw: unknown): "jpg" | "png" {
  return typeof raw === "string" && raw.toLowerCase() === "png" ? "png" : "jpg";
}

/**
 * Step 1 of direct-to-Supabase private NIC upload.
 * Returns one-time signed upload URLs so browser uploads go straight to Supabase Storage
 * and never hit Vercel's 4.5 MB serverless request body limit.
 */
export async function POST(request: Request) {
  const ip = clientIp(request);
  const limit = checkRateLimit("rental_docs_prepare", ip, {
    limit: 20,
    windowMs: 15 * 60 * 1000,
  });

  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many upload attempts. Please wait a few minutes and try again." },
      { status: 429, headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  }

  if (!USE_SUPABASE) {
    return NextResponse.json(
      { mode: "proxy" },
      { headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      frontExt?: string;
      backExt?: string;
    };
    const frontExt = normalizeExt(body.frontExt);
    const backExt = normalizeExt(body.backExt);

    const [front, back] = await Promise.all([
      createSupabaseUploadSlot("front", frontExt),
      createSupabaseUploadSlot("back", backExt),
    ]);

    return NextResponse.json(
      {
        mode: "supabase-direct",
        front,
        back,
      },
      { headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not prepare NIC photo upload.";
    return NextResponse.json(
      { error: message },
      { status: 400, headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  }
}
