import crypto from "crypto";
import type { AdminUser } from "@/types/cms";
import { decryptSecret, hashRecoveryCode, verifyTotp } from "@/lib/totp";

export type SecondFactorResult = "totp" | "recovery" | null;

/**
 * Check a 6-digit authenticator code or a one-time recovery code for a user with 2FA enabled.
 * Mutates `user` (records the used time step / burns the recovery code); the caller must save the db.
 */
export function checkSecondFactor(user: AdminUser, rawCode: string): SecondFactorResult {
  const code = rawCode.trim();
  if (!code || !user.totpEnabled || !user.totpSecretEnc) return null;

  const compact = code.replace(/\s+/g, "");
  if (/^\d{6}$/.test(compact)) {
    const secret = decryptSecret(user.totpSecretEnc);
    if (!secret) return null;
    const step = verifyTotp(secret, compact);
    if (step === null) return null;
    if (user.totpLastStep !== undefined && step <= user.totpLastStep) return null; // replayed code
    user.totpLastStep = step;
    return "totp";
  }

  const hash = hashRecoveryCode(code);
  const list = user.recoveryHashes ?? [];
  const idx = list.findIndex((h) => {
    const a = Buffer.from(h);
    const b = Buffer.from(hash);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
  if (idx < 0) return null;
  user.recoveryHashes = list.filter((_, i) => i !== idx);
  return "recovery";
}
