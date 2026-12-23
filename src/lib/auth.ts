import crypto from "crypto";
import { cookies } from "next/headers";
import { readDb } from "@/lib/store";
import { passwordFingerprint } from "@/lib/password";

export { hashPassword, isLegacyHash, verifyPassword, passwordFingerprint } from "@/lib/password";

export const SESSION_COOKIE_NAME = "ga_tours_admin_session";
const DEV_SECRET = "ga-tours-local-dev-secret-not-for-production";

/** Production refuses to run with a guessable session secret. */
function getSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("ADMIN_SESSION_SECRET must be set to a random string of at least 32 characters.");
  }
  return DEV_SECRET;
}

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: string;
  ph: string;
  exp: number;
}

export function createSessionToken(payload: Omit<SessionPayload, "exp">): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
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
    return payload;
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(token);
  if (!session) return null;
  // The account must still exist and the password must be unchanged since this session started.
  const user = (await readDb()).users.find((u) => u.id === session.userId);
  if (!user || passwordFingerprint(user.passwordHash) !== session.ph) return null;
  return session;
}

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "strict" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 7,
};
