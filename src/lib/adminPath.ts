/**
 * Shared Edge + Node helper for the hidden Admin Portal URL.
 *
 * Configure `ADMIN_SECRET_PATH` in your environment (e.g. `ADMIN_SECRET_PATH=ga-manage-9x4k`)
 * to customize or rotate the secret admin login URL without touching source code.
 * Direct hits to `/admin` always return 404 Not Found.
 */

const DEFAULT_SECRET_SLUG = "ga-portal-7x9k";

export const ADMIN_GATE_HEADER = "x-ga-admin-gate";

export function getAdminSecretPath(): string {
  const raw = (process.env.ADMIN_SECRET_PATH || DEFAULT_SECRET_SLUG)
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .toLowerCase();

  // Never allow the obvious default `/admin` path or invalid characters
  if (!raw || raw === "admin" || !/^[a-z0-9][a-z0-9_-]{3,63}$/.test(raw)) {
    return `/${DEFAULT_SECRET_SLUG}`;
  }
  return `/${raw}`;
}

/**
 * Internal verification marker attached strictly by middleware during a secret-path rewrite.
 * External callers cannot forge it because middleware strips this header on every inbound request.
 */
export function getAdminGateToken(): string {
  const seed = `${process.env.ADMIN_SESSION_SECRET || "ga-local-gate"}:${getAdminSecretPath()}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b);
  }
  return `gate_${(h1 >>> 0).toString(16)}_${(h2 >>> 0).toString(16)}`;
}
