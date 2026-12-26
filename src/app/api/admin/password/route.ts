import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ADMIN_RESPONSE_HEADERS,
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_OPTIONS,
  createSessionToken,
  getAdminSession,
  hashPassword,
  hashUserAgent,
  passwordFingerprint,
  validatePasswordStrength,
  verifyPassword,
} from "@/lib/auth";
import { addActivity, readDb, updateDb } from "@/lib/store";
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

const schema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(12, "Use at least 12 characters.").max(200),
});

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: ADMIN_RESPONSE_HEADERS });
  }

  const ip = clientIp(request);
  const burst = checkRateLimit("admin_pw_burst", `${ip}|${session.userId}`, {
    limit: 6,
    windowMs: 15 * 60 * 1000,
  });
  if (!burst.allowed) {
    return NextResponse.json(
      { error: "Too many password change attempts. Try again shortly." },
      { status: 429, headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(burst) } }
    );
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
  const { currentPassword, newPassword } = parsed.data;
  const strengthError = validatePasswordStrength(newPassword);
  if (strengthError) {
    return NextResponse.json({ error: strengthError }, { status: 400, headers: ADMIN_RESPONSE_HEADERS });
  }

  const id = `${ip}|${session.userId}`;
  const wait = await retryAfter("pw", id);
  if (wait > 0) {
    return NextResponse.json(
      { error: "Too many attempts. Try again in a few minutes." },
      { status: 429, headers: { ...ADMIN_RESPONSE_HEADERS, "Retry-After": String(wait) } }
    );
  }

  const db = await readDb();
  const user = db.users.find((u) => u.id === session.userId);
  if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
    await recordFailure("pw", id, 5);
    await logSecurityEvent("admin_password_change_failed", session.email, ip, "Incorrect current password.");
    return NextResponse.json(
      { error: "Your current password is not correct." },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
  if (newPassword === currentPassword) {
    return NextResponse.json(
      { error: "Choose a password different from the current one." },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
  await clearFailures("pw", id);

  const newHash = hashPassword(newPassword);
  const changed = await updateDb((fresh, tx) => {
    const u = fresh.users.find((x) => x.id === session.userId);
    // Refuse if the password was changed by another request since we checked the current one.
    if (!u || u.passwordHash !== user.passwordHash) {
      tx.noWrite();
      return false;
    }
    u.passwordHash = newHash;
    addActivity(fresh, session.name, "Password Changed", "Account", "Changed the admin password.");
    return true;
  });
  if (!changed) {
    return NextResponse.json(
      { error: "Your password was just changed elsewhere. Sign in again." },
      { status: 409, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
  user.passwordHash = newHash;
  await logSecurityEvent("admin_password_changed", session.email, ip, "Admin password rotated; old sessions invalidated.");

  // Every other signed-in device is signed out; this one stays signed in.
  const token = createSessionToken({
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    ph: passwordFingerprint(user.passwordHash),
    ua: hashUserAgent(request.headers.get("user-agent")),
  });
  const response = NextResponse.json({ ok: true }, { headers: ADMIN_RESPONSE_HEADERS });
  response.cookies.set(SESSION_COOKIE_NAME, token, SESSION_COOKIE_OPTIONS);
  return response;
}
