import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_GATE_HEADER, getAdminGateToken, getAdminSecretPath } from "@/lib/adminPath";
import { localRateCheck, sharedRateCheck, type EdgeRateResult } from "@/lib/edgeRateLimit";

type RateResult = EdgeRateResult;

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

function tooManyResponse(res: RateResult) {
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

/**
 * Strict nonce-based CSP for the admin portal only. The admin page is always server-rendered per
 * request, so Next.js can attach the nonce to its own scripts. Public pages are statically cached
 * and cannot carry a per-request nonce, so they keep the baseline policy from next.config.ts.
 */
function adminCsp(nonce: string): string {
  const isProd = process.env.NODE_ENV === "production";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'` + (isProd ? "" : " 'unsafe-eval'"),
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https:",
    "font-src 'self' data: https://fonts.gstatic.com",
    "connect-src 'self' https://*.supabase.co",
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "object-src 'none'",
    ...(isProd ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

function newNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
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

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const ip = getEdgeIp(request);
  const secretAdminPath = getAdminSecretPath();

  // Strip any externally supplied internal gate header on every inbound request
  const sanitizedHeaders = new Headers(request.headers);
  sanitizedHeaders.delete(ADMIN_GATE_HEADER);

  // 1. Secret Admin Portal rewrite -> internally maps `/<ADMIN_SECRET_PATH>` to `/admin`
  if (pathname === secretAdminPath || pathname.startsWith(`${secretAdminPath}/`)) {
    const portalLimit = await sharedRateCheck("admin_portal", ip, 40, 5 * 60 * 1000);
    if (!portalLimit.allowed) return tooManyResponse(portalLimit);

    const targetUrl = request.nextUrl.clone();
    targetUrl.pathname = "/admin" + pathname.slice(secretAdminPath.length);
    sanitizedHeaders.set(ADMIN_GATE_HEADER, await getAdminGateToken());

    // Strict nonce CSP: Next.js reads the nonce from the request's CSP header and tags its scripts.
    const csp = adminCsp(newNonce());
    sanitizedHeaders.set("Content-Security-Policy", csp);

    const res = NextResponse.rewrite(targetUrl, {
      request: { headers: sanitizedHeaders },
    });
    res.headers.set("Content-Security-Policy", csp);
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
    res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.headers.set("Pragma", "no-cache");
    return res;
  }

  // 2. Hide `/admin`, internal dev routes, and common exploit scanner paths behind a clean 404
  if (isHiddenOrProbePath(pathname)) {
    const probeLimit = await sharedRateCheck("probe", ip, 15, 5 * 60 * 1000);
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
      const check = await sharedRateCheck("edge_auth", ip, 12, 15 * 60 * 1000);
      if (!check.allowed) return tooManyResponse(check);
    } else if (isAdminApi) {
      const check = localRateCheck("edge_admin", ip, 120, 60 * 1000);
      if (!check.allowed) return tooManyResponse(check);
    } else if (isFeedbackApi && request.method === "POST") {
      const check = await sharedRateCheck("edge_feedback", ip, 6, 15 * 60 * 1000);
      if (!check.allowed) return tooManyResponse(check);
    } else if (isRentalDocsUploadApi && request.method === "POST") {
      const check = await sharedRateCheck("edge_rental_docs", ip, 12, 15 * 60 * 1000);
      if (!check.allowed) return tooManyResponse(check);
    } else if (isPublicApi) {
      const check = localRateCheck("edge_public", ip, 60, 60 * 1000);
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
    "/((?!_next/static|_next/image|favicon.ico|apple-touch-icon.png|icon-48.png|icon-96.png|icon-144.png|icon-192.png|icon-512.png|manifest.webmanifest|images/|videos/|robots.txt|sitemap.xml).*)",
  ],
};
