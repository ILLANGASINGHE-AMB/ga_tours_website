import crypto from "crypto";
import { cookies, headers } from "next/headers";
import { kvGet, kvSet } from "@/lib/backend";
import { readDb } from "@/lib/store";
import { passwordFingerprint } from "@/lib/password";

export { hashPassword, isLegacyHash, verifyPassword, passwordFingerprint } from "@/lib/password";

export const SESSION_COOKIE_NAME =
  process.env.NODE_ENV === "production" ? "__Host-ga_tours_admin_session" : "ga_tours_admin_session";
const LEGACY_SESSION_COOKIE_NAME = "ga_tours_admin_session";
const DEV_SECRET = "ga-tours-local-dev-secret-not-for-production";

/** Admin sessions expire after 8 hours maximum (re-authentication required). */
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8;
const SESSION_MAX_AGE_MS = SESSION_MAX_AGE_SECONDS * 1000;
const REVOKED_KEY_PREFIX = "revoked_jti:";

/** Production refuses to run with a guessable session secret. */
function getSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("ADMIN_SESSION_SECRET must be set to a random string of at least 32 characters.");
  }
  return DEV_SECRET;
}

export function hashUserAgent(ua: string | null | undefined): string {
  const normalized = (ua || "").trim().slice(0, 300);
  return crypto.createHash("sha256").update(normalized).digest("hex").slice(0, 16);
}

export interface SessionPayload {
  jti: string;
  userId: string;
  email: string;
  name: string;
  role: string;
  ph: string;
  ua?: string;
  iat: number;
  exp: number;
}

export function createSessionToken(
  payload: Omit<SessionPayload, "jti" | "iat" | "exp">
): string {
  const now = Date.now();
  const fullPayload: SessionPayload = {
    ...payload,
    jti: crypto.randomBytes(16).toString("hex"),
    iat: now,
    exp: now + SESSION_MAX_AGE_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${signature}`;
}

export function verifySessionToken(
  token: string | undefined,
  currentUserAgent?: string | null
): SessionPayload | null {
  if (!token || token.length > 2048) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (!payload.exp || Date.now() > payload.exp) return null;
    if (!payload.userId || !payload.ph) return null;
    // Bind token to the issuing client's User-Agent fingerprint to stop stolen-cookie replay
    if (payload.ua && currentUserAgent !== undefined) {
      if (hashUserAgent(currentUserAgent) !== payload.ua) return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export async function revokeSessionToken(token: string | undefined): Promise<void> {
  const payload = verifySessionToken(token);
  if (!payload?.jti) return;
  try {
    await kvSet(`${REVOKED_KEY_PREFIX}${payload.jti}`, { exp: payload.exp });
  } catch {
    // Best-effort revocation if storage is temporarily unavailable
  }
}

async function isSessionRevoked(jti: string | undefined): Promise<boolean> {
  if (!jti) return false;
  try {
    const found = await kvGet<{ exp?: number }>(`${REVOKED_KEY_PREFIX}${jti}`);
    return Boolean(found && (!found.exp || found.exp > Date.now()));
  } catch {
    return false;
  }
}

export async function getAdminSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const token =
    cookieStore.get(SESSION_COOKIE_NAME)?.value ||
    (SESSION_COOKIE_NAME !== LEGACY_SESSION_COOKIE_NAME
      ? cookieStore.get(LEGACY_SESSION_COOKIE_NAME)?.value
      : undefined);

  const session = verifySessionToken(token, headerStore.get("user-agent"));
  if (!session) return null;
  if (await isSessionRevoked(session.jti)) return null;

  // The account must still exist and the password must be unchanged since this session started.
  const user = (await readDb()).users.find((u) => u.id === session.userId);
  if (!user || passwordFingerprint(user.passwordHash) !== session.ph) return null;
  return session;
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 12) return "Use at least 12 characters.";
  if (password.length > 200) return "Password is too long.";
  if (!/[a-z]/.test(password)) return "Include at least one lowercase letter.";
  if (!/[A-Z]/.test(password)) return "Include at least one uppercase letter.";
  if (!/[0-9]/.test(password)) return "Include at least one number.";
  if (!/[^a-zA-Z0-9]/.test(password)) return "Include at least one special character.";
  return null;
}

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "strict" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: SESSION_MAX_AGE_SECONDS,
};

/** Strict no-cache / no-index headers for all admin API responses. */
export const ADMIN_RESPONSE_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
  "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet",
  "Cross-Origin-Resource-Policy": "same-origin",
};
