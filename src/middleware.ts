import { NextResponse, type NextRequest } from "next/server";

/**
 * Cross-site request protection for the admin API.
 * Any request that changes data must come from this site's own pages. Browsers always label such
 * requests with an Origin header (or Sec-Fetch-Site), so a page on another website cannot forge one.
 */
export function middleware(request: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return NextResponse.next();

  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");

  let allowed = false;
  if (origin) {
    try {
      allowed = new URL(origin).host === host;
    } catch {
      allowed = false;
    }
  } else if (fetchSite) {
    allowed = fetchSite === "same-origin" || fetchSite === "none";
  }

  if (!allowed) {
    return NextResponse.json({ error: "Cross-site request blocked." }, { status: 403 });
  }
  return NextResponse.next();
}

export const config = { matcher: "/api/admin/:path*" };
