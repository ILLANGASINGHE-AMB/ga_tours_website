import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/store";
import {
  ADMIN_RESPONSE_HEADERS,
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_OPTIONS,
  createSessionToken,
  hashPassword,
  hashUserAgent,
  isLegacyHash,
  passwordFingerprint,
  revokeSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { IS_SERVERLESS, USE_SUPABASE } from "@/lib/backend";
import { checkSecondFactor, type SecondFactorResult } from "@/lib/twoFactor";
import {
  checkRateLimit,
  clearFailures,
  clientIp,
  logSecurityEvent,
  rateLimitHeaders,
  recordFailure,
  retryAfter,
} from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

const MAX_PER_ACCOUNT = 5;
const MAX_PER_IP = 15;
// Compared against when the email is unknown so a missing account takes as long as a wrong password.
const DUMMY_HASH = hashPassword("dummy-password-for-timing");

export async function POST(request: Request) {
  if (IS_SERVERLESS && !USE_SUPABASE) {
    return NextResponse.json(
      { error: "Cloud storage is not configured. Add the Supabase settings in Vercel, then redeploy." },
      { status: 503, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
  try {
    const ip = clientIp(request);
    const burst = checkRateLimit("admin_auth_burst", ip, {
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!burst.allowed) {
      await logSecurityEvent("admin_login_rate_limited", "anonymous", ip, "Burst rate limit exceeded.");
      return NextResponse.json(
        { error: `Too many sign-in requests. Try again in ${Math.ceil(burst.retryAfter / 60)} minute(s).` },
        { status: 429, headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(burst) } }
      );
    }

    const contentType = request.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return NextResponse.json(
        { error: "Invalid request content type." },
        { status: 415, headers: ADMIN_RESPONSE_HEADERS }
      );
    }

    const body = (await request.json()) as { email?: string; password?: string; code?: string };
    const email = (body.email || "").trim().toLowerCase().slice(0, 200);
    const password = (body.password || "").slice(0, 200);

    const wait = Math.max(await retryAfter("ip", ip), await retryAfter("acct", `${ip}|${email}`));
    if (wait > 0) {
      await logSecurityEvent("admin_login_locked", email || "unknown", ip, `Locked out for ${wait}s.`);
      return NextResponse.json(
        { error: `Too many failed attempts. Try again in ${Math.ceil(wait / 60)} minute(s).` },
        { status: 429, headers: { ...ADMIN_RESPONSE_HEADERS, "Retry-After": String(wait) } }
      );
    }

    const db = await readDb();
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    const ok = verifyPassword(password, user ? user.passwordHash : DUMMY_HASH) && Boolean(user);

    // A live site never accepts the old built-in starter password.
    const isStarter =
      ok && process.env.NODE_ENV === "production" && verifyPassword("GATours@2026", user!.passwordHash);

    if (!user || !ok || isStarter) {
      const acctFails = await recordFailure("acct", `${ip}|${email}`, MAX_PER_ACCOUNT);
      await recordFailure("ip", ip, MAX_PER_IP);
      await logSecurityEvent(
        "admin_login_failed",
        email || "unknown",
        ip,
        isStarter ? "Blocked starter password in production." : `Failed attempt #${acctFails}.`
      );
      return NextResponse.json(
        {
          error: isStarter
            ? "The starter password is disabled on the live site. Reset the admin password."
            : "Invalid email or password.",
        },
        { status: 401, headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(burst) } }
      );
    }

    // Second factor: the password was correct, but the account also needs a code from the authenticator app.
    const code = typeof body.code === "string" ? body.code.slice(0, 32) : "";
    if (user.totpEnabled && !code.trim()) {
      return NextResponse.json(
        { needsCode: true },
        { headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(burst) } }
      );
    }

    // Use up the code (and upgrade an old password hash) in one atomic save: if two requests race with
    // the same code, only one save succeeds and the other re-reads the data, sees the code used, and fails.
    const outcome = await updateDb((fresh, tx) => {
      const u = fresh.users.find((x) => x.id === user.id);
      if (!u) {
        tx.noWrite();
        return null;
      }
      let factor: SecondFactorResult = null;
      if (u.totpEnabled) {
        factor = checkSecondFactor(u, code);
        if (!factor) {
          tx.noWrite();
          return null;
        }
      }
      if (isLegacyHash(u.passwordHash)) {
        u.passwordHash = hashPassword(password); // upgrade to a per-user salt
      } else if (!factor) {
        tx.noWrite();
      }
      return { user: { ...u }, factor, recoveryLeft: u.recoveryHashes?.length ?? 0 };
    });

    if (!outcome) {
      const acctFails = await recordFailure("acct", `${ip}|${email}`, MAX_PER_ACCOUNT);
      await recordFailure("ip", ip, MAX_PER_IP);
      await logSecurityEvent("admin_2fa_failed", email, ip, `Wrong verification code (attempt #${acctFails}).`);
      return NextResponse.json(
        { error: "That verification code is not correct.", needsCode: true },
        { status: 401, headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(burst) } }
      );
    }
    if (outcome.factor === "recovery") {
      await logSecurityEvent("admin_2fa_recovery_used", email, ip, `Recovery code used; ${outcome.recoveryLeft} left.`);
    }

    await clearFailures("acct", `${ip}|${email}`);

    const signedIn = outcome.user;
    const token = createSessionToken({
      userId: signedIn.id,
      email: signedIn.email,
      name: signedIn.name,
      role: signedIn.role,
      ph: passwordFingerprint(signedIn.passwordHash),
      ua: hashUserAgent(request.headers.get("user-agent")),
    });

    await logSecurityEvent("admin_login_success", user.email, ip, "Admin signed in.");

    const response = NextResponse.json(
      { user: { id: user.id, email: user.email, name: user.name, role: user.role } },
      { headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(burst) } }
    );
    response.cookies.set(SESSION_COOKIE_NAME, token, SESSION_COOKIE_OPTIONS);
    return response;
  } catch {
    return NextResponse.json(
      { error: "Authentication error." },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
}

export async function DELETE(request: Request) {
  const cookieStore = await cookies();
  const currentToken =
    cookieStore.get(SESSION_COOKIE_NAME)?.value ||
    cookieStore.get("ga_tours_admin_session")?.value;

  await revokeSessionToken(currentToken);
  await logSecurityEvent("admin_logout", "admin", clientIp(request), "Admin signed out & session revoked.");

  const response = NextResponse.json({ ok: true }, { headers: ADMIN_RESPONSE_HEADERS });
  response.cookies.set(SESSION_COOKIE_NAME, "", { ...SESSION_COOKIE_OPTIONS, maxAge: 0 });
  if (SESSION_COOKIE_NAME !== "ga_tours_admin_session") {
    response.cookies.set("ga_tours_admin_session", "", { ...SESSION_COOKIE_OPTIONS, maxAge: 0 });
  }
  return response;
}
