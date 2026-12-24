import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN_RESPONSE_HEADERS, getAdminSession, verifyPassword } from "@/lib/auth";
import { addActivity, readDb, writeDb } from "@/lib/store";
import {
  checkRateLimit,
  clearFailures,
  clientIp,
  logSecurityEvent,
  rateLimitHeaders,
  recordFailure,
  retryAfter,
} from "@/lib/rateLimit";
import {
  encryptSecret,
  decryptSecret,
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  otpauthUri,
  verifyTotp,
} from "@/lib/totp";
import { checkSecondFactor } from "@/lib/twoFactor";

export const dynamic = "force-dynamic";

const ISSUER = "GA Tours Admin";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("begin"), password: z.string().min(1).max(200) }),
  z.object({ action: z.literal("enable"), code: z.string().min(6).max(12) }),
  z.object({ action: z.literal("disable"), password: z.string().min(1).max(200), code: z.string().min(6).max(32) }),
]);

function json(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { ...ADMIN_RESPONSE_HEADERS, ...extra } });
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) return json({ error: "Unauthorized" }, 401);
  const user = (await readDb()).users.find((u) => u.id === session.userId);
  if (!user) return json({ error: "Unauthorized" }, 401);
  return json({ enabled: Boolean(user.totpEnabled), recoveryLeft: user.recoveryHashes?.length ?? 0 });
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return json({ error: "Unauthorized" }, 401);

  const ip = clientIp(request);
  const burst = checkRateLimit("admin_2fa_burst", `${ip}|${session.userId}`, { limit: 10, windowMs: 15 * 60 * 1000 });
  if (!burst.allowed) {
    return json({ error: "Too many attempts. Try again shortly." }, 429, rateLimitHeaders(burst));
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "Invalid request." }, 400);
  const input = parsed.data;

  const failId = `${ip}|${session.userId}`;
  const wait = await retryAfter("2fa", failId);
  if (wait > 0) return json({ error: "Too many attempts. Try again in a few minutes." }, 429, { "Retry-After": String(wait) });

  const db = await readDb();
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) return json({ error: "Unauthorized" }, 401);

  async function fail(message: string, event: string) {
    await recordFailure("2fa", failId, 5);
    await logSecurityEvent(event, session!.email, ip, message);
    return json({ error: message }, 400);
  }

  if (input.action === "begin") {
    if (user.totpEnabled) return json({ error: "Two-factor sign-in is already on." }, 400);
    if (!verifyPassword(input.password, user.passwordHash)) {
      return fail("Your current password is not correct.", "admin_2fa_setup_failed");
    }
    const secret = generateTotpSecret();
    user.totpSecretEnc = encryptSecret(secret); // stays inactive until a code is confirmed
    await writeDb(db);
    return json({ secret, uri: otpauthUri(secret, user.email, ISSUER) });
  }

  if (input.action === "enable") {
    if (user.totpEnabled) return json({ error: "Two-factor sign-in is already on." }, 400);
    const secret = user.totpSecretEnc ? decryptSecret(user.totpSecretEnc) : null;
    if (!secret) return json({ error: "Start the setup again." }, 400);
    const step = verifyTotp(secret, input.code);
    if (step === null) return fail("That code is not correct. Check the time on your phone and try again.", "admin_2fa_setup_failed");

    const codes = generateRecoveryCodes();
    user.totpEnabled = true;
    user.totpLastStep = step;
    user.recoveryHashes = codes.map(hashRecoveryCode);
    addActivity(db, session.name, "Two-Factor Enabled", "Account", "Turned on two-factor sign-in.");
    await writeDb(db);
    await clearFailures("2fa", failId);
    await logSecurityEvent("admin_2fa_enabled", session.email, ip, "Two-factor sign-in enabled.");
    return json({ ok: true, recoveryCodes: codes });
  }

  // disable
  if (!user.totpEnabled) return json({ error: "Two-factor sign-in is not on." }, 400);
  if (!verifyPassword(input.password, user.passwordHash)) {
    return fail("Your current password is not correct.", "admin_2fa_disable_failed");
  }
  if (!checkSecondFactor(user, input.code)) {
    return fail("That verification code is not correct.", "admin_2fa_disable_failed");
  }
  user.totpEnabled = false;
  delete user.totpSecretEnc;
  delete user.totpLastStep;
  delete user.recoveryHashes;
  addActivity(db, session.name, "Two-Factor Disabled", "Account", "Turned off two-factor sign-in.");
  await writeDb(db);
  await clearFailures("2fa", failId);
  await logSecurityEvent("admin_2fa_disabled", session.email, ip, "Two-factor sign-in disabled.");
  return json({ ok: true });
}
