import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_GATE_HEADER, getAdminGateToken, getAdminSecretPath } from "@/lib/adminPath";

interface EdgeBucket {
  count: number;
  resetAt: number;
}

const MAX_EDGE_BUCKETS = 3000;
const edgeBuckets = new Map<string, EdgeBucket>();

function getEdgeIp(request: NextRequest): string {
  const candidates = [
    request.headers.get("x-vercel-forwarded-for"),
    request.headers.get("cf-connecting-ip"),
    request.headers.get("x-real-ip"),
    request.headers.get("x-forwarded-for"),
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    const first = raw.split(",")[0]?.trim();
    if (first && first.length <= 64 && /^[0-9a-fA-F:.,]+$/.test(first)) {
      return first;
    }
  }
  return "unknown";
}

function edgeRateCheck(scope: string, ip: string, limit: number, windowMs: number) {
  const now = Date.now();
  if (edgeBuckets.size >= MAX_EDGE_BUCKETS) {
    for (const [k, v] of edgeBuckets) {
      if (v.resetAt <= now) edgeBuckets.delete(k);
    }
  }
  const key = `${scope}:${ip}`;
  const existing = edgeBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    edgeBuckets.set(key, { count: 1, resetAt });
    return { allowed: true, limit, remaining: Math.max(0, limit - 1), resetAt, retryAfter: 0 };
  }
  existing.count += 1;
  const allowed = existing.count <= limit;
  const remaining = Math.max(0, limit - existing.count);
  const retryAfter = allowed ? 0 : Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  return { allowed, limit, remaining, resetAt: existing.resetAt, retryAfter };
}

function tooManyResponse(res: ReturnType<typeof edgeRateCheck>) {
  return NextResponse.json(
    { error: "Too many requests. Please try again shortly." },
    {
      status: 429,
      headers: {
        "Retry-After": String(res.retryAfter),
        "X-RateLimit-Limit": String(res.limit),
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": String(Math.ceil(res.resetAt / 1000)),
        "Cache-Control": "no-store",
      },
    }
  );
}

function isSameOriginMutation(request: NextRequest): boolean {
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");

  if (origin) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  if (fetchSite) {
    return fetchSite === "same-origin" || fetchSite === "none";
  }
  return false;
}

/** Common scanner, CMS exploit, secret file, and hidden internal paths that always return 404. */
const HIDDEN_EXACT_OR_PREFIX = [
  "/admin",
  "/freight-scroll",
  "/wp-admin",
  "/wp-login.php",
  "/wp-content",
  "/wp-includes",
  "/xmlrpc.php",
  "/phpmyadmin",
  "/pma",
  "/administrator",
  "/cpanel",
  "/webmail",
  "/config.php",
  "/server-status",
  "/.env",
  "/.git",
  "/.htaccess",
  "/.well-known/security-internal",
];

function isHiddenOrProbePath(pathname: string): boolean {
  const lower = pathname.toLowerCase();
  for (const prefix of HIDDEN_EXACT_OR_PREFIX) {
    if (lower === prefix || lower.startsWith(`${prefix}/`) || lower.startsWith(`${prefix}.`)) {
      return true;
    }
  }
  return false;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const ip = getEdgeIp(request);
  const secretAdminPath = getAdminSecretPath();

  // Strip any externally supplied internal gate header on every inbound request
  const sanitizedHeaders = new Headers(request.headers);
  sanitizedHeaders.delete(ADMIN_GATE_HEADER);

  // 1. Secret Admin Portal rewrite -> internally maps `/<ADMIN_SECRET_PATH>` to `/admin`
  if (pathname === secretAdminPath || pathname.startsWith(`${secretAdminPath}/`)) {
    const portalLimit = edgeRateCheck("admin_portal", ip, 40, 5 * 60 * 1000);
    if (!portalLimit.allowed) return tooManyResponse(portalLimit);

    const targetUrl = request.nextUrl.clone();
    targetUrl.pathname = "/admin" + pathname.slice(secretAdminPath.length);
    sanitizedHeaders.set(ADMIN_GATE_HEADER, getAdminGateToken());

    const res = NextResponse.rewrite(targetUrl, {
      request: { headers: sanitizedHeaders },
    });
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
    res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.headers.set("Pragma", "no-cache");
    return res;
  }

  // 2. Hide `/admin`, internal dev routes, and common exploit scanner paths behind a clean 404
  if (isHiddenOrProbePath(pathname)) {
    const probeLimit = edgeRateCheck("probe", ip, 15, 5 * 60 * 1000);
    if (!probeLimit.allowed) return tooManyResponse(probeLimit);

    const notFoundUrl = request.nextUrl.clone();
    notFoundUrl.pathname = "/not-found";
    const res = NextResponse.rewrite(notFoundUrl, {
      status: 404,
      request: { headers: sanitizedHeaders },
    });
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    res.headers.set("Cache-Control", "no-store");
    return res;
  }

  // 3. API Security: Rate Limiting + Cross-Site Request (CSRF) Protection
  if (pathname.startsWith("/api/")) {
    const isAdminApi = pathname.startsWith("/api/admin/");
    const isFeedbackApi = pathname === "/api/feedback";
    const isRentalDocsUploadApi =
      pathname === "/api/rental-documents" || pathname === "/api/rental-documents/prepare";
    const isPublicApi = pathname === "/api/public";
    const isMutation = !["GET", "HEAD", "OPTIONS"].includes(request.method);

    // Block cross-site mutations to admin, feedback & rental document upload endpoints
    if ((isAdminApi || isFeedbackApi || isRentalDocsUploadApi) && isMutation && !isSameOriginMutation(request)) {
      return NextResponse.json(
        { error: "Cross-site request blocked." },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }

    // Per-endpoint Edge rate limits
    if (pathname === "/api/admin/auth" && request.method === "POST") {
      const check = edgeRateCheck("edge_auth", ip, 12, 15 * 60 * 1000);
      if (!check.allowed) return tooManyResponse(check);
    } else if (isAdminApi) {
      const check = edgeRateCheck("edge_admin", ip, 120, 60 * 1000);
      if (!check.allowed) return tooManyResponse(check);
    } else if (isFeedbackApi && request.method === "POST") {
      const check = edgeRateCheck("edge_feedback", ip, 6, 15 * 60 * 1000);
      if (!check.allowed) return tooManyResponse(check);
    } else if (isRentalDocsUploadApi && request.method === "POST") {
      const check = edgeRateCheck("edge_rental_docs", ip, 12, 15 * 60 * 1000);
      if (!check.allowed) return tooManyResponse(check);
    } else if (isPublicApi) {
      const check = edgeRateCheck("edge_public", ip, 60, 60 * 1000);
      if (!check.allowed) return tooManyResponse(check);
    }

    const res = NextResponse.next({ request: { headers: sanitizedHeaders } });
    if (isAdminApi) {
      res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
      res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
      res.headers.set("Cross-Origin-Resource-Policy", "same-origin");
    }
    return res;
  }

  return NextResponse.next({ request: { headers: sanitizedHeaders } });
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|images/|videos/|robots.txt|sitemap.xml).*)",
  ],
};
