import { NextResponse } from "next/server";
import { checkRateLimit, clientIp, rateLimitHeaders } from "@/lib/rateLimit";
import { getPublicData } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limit = checkRateLimit("public_api", clientIp(request), {
    limit: 60,
    windowMs: 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again shortly." },
      { status: 429, headers: rateLimitHeaders(limit) }
    );
  }

  const data = await getPublicData();
  return NextResponse.json(data, {
    headers: {
      ...rateLimitHeaders(limit),
      "Cache-Control": "public, s-maxage=15, stale-while-revalidate=60",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
