import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN_RESPONSE_HEADERS, getAdminSession, verifyPassword } from "@/lib/auth";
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
    const started = await updateDb((fresh, tx) => {
      const u = fresh.users.find((x) => x.id === session.userId);
      if (!u || u.totpEnabled) {
        tx.noWrite();
        return false;
      }
      u.totpSecretEnc = encryptSecret(secret); // stays inactive until a code is confirmed
      return true;
    });
    if (!started) return json({ error: "Two-factor sign-in is already on." }, 400);
    return json({ secret, uri: otpauthUri(secret, user.email, ISSUER) });
  }

  if (input.action === "enable") {
    const codes = generateRecoveryCodes();
    // Check and turn on in one atomic save, so two racing requests cannot both enable it.
    const outcome = await updateDb((fresh, tx): "on" | "already" | "restart" | "badcode" => {
      const u = fresh.users.find((x) => x.id === session.userId);
      const stop = (r: "already" | "restart" | "badcode") => {
        tx.noWrite();
        return r;
      };
      if (!u) return stop("restart");
      if (u.totpEnabled) return stop("already");
      const secret = u.totpSecretEnc ? decryptSecret(u.totpSecretEnc) : null;
      if (!secret) return stop("restart");
      const step = verifyTotp(secret, input.code);
      if (step === null) return stop("badcode");
      u.totpEnabled = true;
      u.totpLastStep = step;
      u.recoveryHashes = codes.map(hashRecoveryCode);
      addActivity(fresh, session.name, "Two-Factor Enabled", "Account", "Turned on two-factor sign-in.");
      return "on";
    });
    if (outcome === "already") return json({ error: "Two-factor sign-in is already on." }, 400);
    if (outcome === "restart") return json({ error: "Start the setup again." }, 400);
    if (outcome === "badcode") {
      return fail("That code is not correct. Check the time on your phone and try again.", "admin_2fa_setup_failed");
    }
    await clearFailures("2fa", failId);
    await logSecurityEvent("admin_2fa_enabled", session.email, ip, "Two-factor sign-in enabled.");
    return json({ ok: true, recoveryCodes: codes });
  }

  // disable
  if (!user.totpEnabled) return json({ error: "Two-factor sign-in is not on." }, 400);
  if (!verifyPassword(input.password, user.passwordHash)) {
    return fail("Your current password is not correct.", "admin_2fa_disable_failed");
  }
  // Use up the code and turn 2FA off in one atomic save (a code can only be used once).
  const disabled = await updateDb((fresh, tx) => {
    const u = fresh.users.find((x) => x.id === session.userId);
    if (!u || !u.totpEnabled || !checkSecondFactor(u, input.code)) {
      tx.noWrite();
      return false;
    }
    u.totpEnabled = false;
    delete u.totpSecretEnc;
    delete u.totpLastStep;
    delete u.recoveryHashes;
    addActivity(fresh, session.name, "Two-Factor Disabled", "Account", "Turned off two-factor sign-in.");
    return true;
  });
  if (!disabled) {
    return fail("That verification code is not correct.", "admin_2fa_disable_failed");
  }
  await clearFailures("2fa", failId);
  await logSecurityEvent("admin_2fa_disabled", session.email, ip, "Two-factor sign-in disabled.");
  return json({ ok: true });
}
