/**
 * Shared Edge + Node helper for the hidden Admin Portal URL.
 *
 * Configure `ADMIN_SECRET_PATH` in your environment (e.g. `ADMIN_SECRET_PATH=ga-manage-9x4k`)
 * to customize or rotate the secret admin login URL without touching source code.
 * Direct hits to `/admin` always return 404 Not Found.
 *
 * IMPORTANT: the built-in fallback slug below is public (it is in the source code), so in production
 * always set your own long random ADMIN_SECRET_PATH.
 */

const DEFAULT_SECRET_SLUG = "ga-portal-7x9k";

export const ADMIN_GATE_HEADER = "x-ga-admin-gate";

let warnedDefaultPath = false;

export function getAdminSecretPath(): string {
  const raw = (process.env.ADMIN_SECRET_PATH || DEFAULT_SECRET_SLUG)
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .toLowerCase();

  // Never allow the obvious default `/admin` path or invalid characters
  const slug = !raw || raw === "admin" || !/^[a-z0-9][a-z0-9_-]{3,63}$/.test(raw) ? DEFAULT_SECRET_SLUG : raw;

  if (slug === DEFAULT_SECRET_SLUG && process.env.NODE_ENV === "production" && !warnedDefaultPath) {
    warnedDefaultPath = true;
    console.warn(
      "[security] ADMIN_SECRET_PATH is unset or still the public default. Set it to a long random value (e.g. ga-" +
        "<20 random characters>) so the admin URL cannot be guessed."
    );
  }
  return `/${slug}`;
}

/**
 * Internal verification marker attached strictly by middleware during a secret-path rewrite.
 * It is an HMAC-SHA256 keyed with ADMIN_SESSION_SECRET (Web Crypto, so it works on Edge and Node).
 * External callers cannot forge it because middleware strips this header on every inbound request.
 */
export async function getAdminGateToken(): Promise<string> {
  const secret = process.env.ADMIN_SESSION_SECRET || "ga-local-gate";
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`admin-gate:${getAdminSecretPath()}`));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
