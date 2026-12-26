/**
 * Edge-safe rate limiter for middleware.
 *
 * Counters are shared across every serverless instance by storing them in the Supabase `rate_limits`
 * table (the same table the login lockout uses). If Supabase is not configured, the table is missing,
 * or the call is slow/fails, it falls back to a per-instance in-memory counter so the site never
 * becomes unavailable because of the limiter.
 *
 * Uses only Web APIs (fetch + crypto.subtle) so it runs in the Edge runtime.
 */

export interface EdgeRateResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfter: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

const MAX_BUCKETS = 3000;
const memory = new Map<string, Bucket>();
const SHARED_TIMEOUT_MS = 1500;
let sharedUnavailableUntil = 0;
let atomicHitFnAvailable: boolean | null = null;

function supabaseConfig(): { url: string; key: string } | null {
  const url = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  return url && key ? { url, key } : null;
}

function result(count: number, limit: number, resetAt: number, now: number): EdgeRateResult {
  const allowed = count <= limit;
  return {
    allowed,
    limit,
    remaining: Math.max(0, limit - count),
    resetAt,
    retryAfter: allowed ? 0 : Math.max(1, Math.ceil((resetAt - now) / 1000)),
  };
}

function memoryCheck(key: string, limit: number, windowMs: number): EdgeRateResult {
  const now = Date.now();
  if (memory.size >= MAX_BUCKETS) {
    for (const [k, v] of memory) if (v.resetAt <= now) memory.delete(k);
    if (memory.size >= MAX_BUCKETS) memory.clear();
  }
  const existing = memory.get(key);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    memory.set(key, { count: 1, resetAt });
    return result(1, limit, resetAt, now);
  }
  existing.count += 1;
  return result(existing.count, limit, existing.resetAt, now);
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 24);
}

interface Row {
  count: number;
  window_start: string;
  expires_at: string;
}

async function sharedCheck(
  cfg: { url: string; key: string },
  key: string,
  limit: number,
  windowMs: number
): Promise<EdgeRateResult | null> {
  const now = Date.now();
  const headers = { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` };
  const signal = AbortSignal.timeout(SHARED_TIMEOUT_MS);

  // Preferred: count in one locked database statement (migration 16), so simultaneous requests are
  // all counted.
  if (atomicHitFnAvailable !== false) {
    const rpc = await fetch(`${cfg.url}/rest/v1/rpc/rl_hit`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ p_key: key, p_window_seconds: Math.ceil(windowMs / 1000) }),
      cache: "no-store",
      signal,
    });
    if (rpc.ok) {
      const row = ((await rpc.json()) as { out_count: number; out_window_start: string }[])[0];
      const start = row ? Date.parse(row.out_window_start) : NaN;
      if (row && typeof row.out_count === "number" && Number.isFinite(start)) {
        atomicHitFnAvailable = true;
        return result(row.out_count, limit, start + windowMs, now);
      }
      return null;
    }
    const txt = await rpc.text().catch(() => "");
    if (rpc.status === 404 || txt.includes("PGRST202")) {
      atomicHitFnAvailable = false; // migration 16 not run yet: use the older method below
    } else {
      return null;
    }
  }

  // Fallback: read, add 1, write back.
  const read = await fetch(
    `${cfg.url}/rest/v1/rate_limits?key=eq.${encodeURIComponent(key)}&select=count,window_start,expires_at&limit=1`,
    { headers, cache: "no-store", signal }
  );
  if (!read.ok) return null;
  const row = ((await read.json()) as Row[])[0];

  let count = 1;
  let windowStart = now;
  if (row) {
    const start = new Date(row.window_start).getTime();
    if (Number.isFinite(start) && start + windowMs > now) {
      windowStart = start;
      count = row.count + 1;
    }
  }
  const resetAt = windowStart + windowMs;

  const write = await fetch(`${cfg.url}/rest/v1/rate_limits?on_conflict=key`, {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify({
      key,
      count,
      window_start: new Date(windowStart).toISOString(),
      locked_until: null,
      expires_at: new Date(resetAt + 60_000).toISOString(),
    }),
    cache: "no-store",
    signal,
  });
  if (!write.ok) return null;
  return result(count, limit, resetAt, now);
}

/** Cross-instance rate limit (falls back to in-memory). Use for sensitive, low-volume endpoints. */
export async function sharedRateCheck(
  scope: string,
  id: string,
  limit: number,
  windowMs: number
): Promise<EdgeRateResult> {
  const cfg = supabaseConfig();
  if (cfg && Date.now() >= sharedUnavailableUntil) {
    try {
      const key = `rl:edge_${scope}:${await sha256Hex(id)}`;
      const shared = await sharedCheck(cfg, key, limit, windowMs);
      if (shared) return shared;
      sharedUnavailableUntil = Date.now() + 30_000; // table missing or DB error: pause shared mode briefly
    } catch {
      sharedUnavailableUntil = Date.now() + 30_000;
    }
  }
  return memoryCheck(`${scope}:${id}`, limit, windowMs);
}

/** Per-instance only (no network). Use for high-volume or already-authenticated endpoints. */
export function localRateCheck(scope: string, id: string, limit: number, windowMs: number): EdgeRateResult {
  return memoryCheck(`${scope}:${id}`, limit, windowMs);
}
