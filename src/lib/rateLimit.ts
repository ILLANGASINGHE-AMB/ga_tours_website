import crypto from "crypto";
import { USE_SUPABASE, kvDelete, kvGet, kvSet, supabaseHeaders, supabaseUrl } from "@/lib/backend";

interface FailureEntry {
  count: number;
  first: number;
  lockedUntil: number;
}

interface WindowBucket {
  count: number;
  resetAt: number;
}

const FAILURE_WINDOW_MS = 15 * 60 * 1000;
const BASE_LOCKOUT_MS = 15 * 60 * 1000;
const ESCALATED_LOCKOUT_MS = 60 * 60 * 1000;
const MAX_MEM_BUCKETS = 4000;

const memoryWindows = new Map<string, WindowBucket>();
let rateLimitsTableAvailable: boolean | null = null;
let auditTableAvailable: boolean | null = null;

function pruneMemoryWindows(now: number) {
  if (memoryWindows.size < MAX_MEM_BUCKETS) return;
  for (const [k, v] of memoryWindows) {
    if (v.resetAt <= now) memoryWindows.delete(k);
  }
  if (memoryWindows.size >= MAX_MEM_BUCKETS) {
    const excess = memoryWindows.size - Math.floor(MAX_MEM_BUCKETS * 0.75);
    let i = 0;
    for (const k of memoryWindows.keys()) {
      memoryWindows.delete(k);
      if (++i >= excess) break;
    }
  }
}

const keyFor = (scope: string, id: string) =>
  `rl:${scope}:${crypto.createHash("sha256").update(id).digest("hex").slice(0, 24)}`;

export function hashIdentifier(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex").slice(0, 20);
}

/**
 * Extract the best-available client IP address from trusted proxy headers.
 * Prioritizes platform-controlled headers (Vercel / Cloudflare / X-Real-IP) over X-Forwarded-For
 * to reduce header-spoofing exposure.
 */
export function clientIp(request: Request): string {
  const candidates = [
    request.headers.get("x-vercel-forwarded-for"),
    request.headers.get("cf-connecting-ip"),
    request.headers.get("x-real-ip"),
    request.headers.get("x-forwarded-for"),
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    const first = raw.split(",")[0]?.trim();
    if (first && first.length <= 64 && /^[0-9a-fA-F:.,]+$/.test(first)) {
      return first;
    }
  }
  return "unknown";
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfter: number;
}

/**
 * Fast fixed-window rate limiter for API routes (memory-backed per instance;
 * combine with `retryAfter`/`recordFailure` for persistent cross-instance auth lockouts).
 */
export function checkRateLimit(
  scope: string,
  id: string,
  opts: { limit: number; windowMs: number }
): RateLimitResult {
  const now = Date.now();
  pruneMemoryWindows(now);
  const key = keyFor(scope, id);
  const existing = memoryWindows.get(key);

  if (!existing || existing.resetAt <= now) {
    const resetAt = now + opts.windowMs;
    memoryWindows.set(key, { count: 1, resetAt });
    return {
      allowed: true,
      limit: opts.limit,
      remaining: Math.max(0, opts.limit - 1),
      resetAt,
      retryAfter: 0,
    };
  }

  existing.count += 1;
  const allowed = existing.count <= opts.limit;
  const remaining = Math.max(0, opts.limit - existing.count);
  const retry = allowed ? 0 : Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  return {
    allowed,
    limit: opts.limit,
    remaining,
    resetAt: existing.resetAt,
    retryAfter: retry,
  };
}

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
  };
  if (!result.allowed && result.retryAfter > 0) {
    headers["Retry-After"] = String(result.retryAfter);
  }
  return headers;
}

/* ---------- Persistent failure lockout (Postgres rate_limits table -> KV fallback) ---------- */

interface RateLimitRow {
  key: string;
  count: number;
  window_start: string;
  locked_until: string | null;
  expires_at: string;
}

async function pgGetFailure(key: string): Promise<FailureEntry | null | "unavailable"> {
  if (!USE_SUPABASE || rateLimitsTableAvailable === false) return "unavailable";
  try {
    const res = await fetch(
      `${supabaseUrl()}/rest/v1/rate_limits?key=eq.${encodeURIComponent(key)}&select=key,count,window_start,locked_until,expires_at&limit=1`,
      { headers: supabaseHeaders(), cache: "no-store" }
    );
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      if (res.status === 404 || txt.includes("PGRST205") || txt.includes("does not exist")) {
        rateLimitsTableAvailable = false;
      }
      return "unavailable";
    }
    rateLimitsTableAvailable = true;
    const rows = (await res.json()) as RateLimitRow[];
    const row = rows[0];
    if (!row) return null;
    return {
      count: row.count,
      first: new Date(row.window_start).getTime(),
      lockedUntil: row.locked_until ? new Date(row.locked_until).getTime() : 0,
    };
  } catch {
    return "unavailable";
  }
}

async function pgSetFailure(key: string, entry: FailureEntry): Promise<boolean> {
  if (!USE_SUPABASE || rateLimitsTableAvailable === false) return false;
  try {
    const expiresAt = Math.max(entry.first + FAILURE_WINDOW_MS, entry.lockedUntil) + 60_000;
    const res = await fetch(`${supabaseUrl()}/rest/v1/rate_limits?on_conflict=key`, {
      method: "POST",
      headers: supabaseHeaders({
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      }),
      body: JSON.stringify({
        key,
        count: entry.count,
        window_start: new Date(entry.first).toISOString(),
        locked_until: entry.lockedUntil ? new Date(entry.lockedUntil).toISOString() : null,
        expires_at: new Date(expiresAt).toISOString(),
      }),
      cache: "no-store",
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      if (res.status === 404 || txt.includes("PGRST205") || txt.includes("does not exist")) {
        rateLimitsTableAvailable = false;
      }
      return false;
    }
    rateLimitsTableAvailable = true;
    return true;
  } catch {
    return false;
  }
}

async function pgDeleteFailure(key: string): Promise<boolean> {
  if (!USE_SUPABASE || rateLimitsTableAvailable === false) return false;
  try {
    const res = await fetch(
      `${supabaseUrl()}/rest/v1/rate_limits?key=eq.${encodeURIComponent(key)}`,
      { method: "DELETE", headers: supabaseHeaders(), cache: "no-store" }
    );
    return res.ok;
  } catch {
    return false;
  }
}

let atomicFailureFnAvailable: boolean | null = null;

/**
 * Count a failure in one locked database statement (Supabase function from migration 16), so
 * simultaneous attempts are all counted. Returns null if the function is not available.
 */
async function pgRecordFailureAtomic(key: string, max: number): Promise<number | null> {
  if (!USE_SUPABASE || atomicFailureFnAvailable === false) return null;
  try {
    const res = await fetch(`${supabaseUrl()}/rest/v1/rpc/rl_record_failure`, {
      method: "POST",
      headers: supabaseHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        p_key: key,
        p_max: max,
        p_window_seconds: FAILURE_WINDOW_MS / 1000,
        p_base_lock_seconds: BASE_LOCKOUT_MS / 1000,
        p_escalated_lock_seconds: ESCALATED_LOCKOUT_MS / 1000,
      }),
      cache: "no-store",
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      if (res.status === 404 || txt.includes("PGRST202")) atomicFailureFnAvailable = false;
      return null;
    }
    const rows = (await res.json()) as { out_count: number }[];
    const count = rows[0]?.out_count;
    if (typeof count !== "number") return null;
    atomicFailureFnAvailable = true;
    return count;
  } catch {
    return null;
  }
}

/** Seconds the caller must wait, or 0 if allowed. */
export async function retryAfter(scope: string, id: string): Promise<number> {
  const key = keyFor(scope, id);
  const pgEntry = await pgGetFailure(key);
  const e = pgEntry === "unavailable" ? await kvGet<FailureEntry>(key) : pgEntry;
  if (!e || !e.lockedUntil || e.lockedUntil <= Date.now()) return 0;
  return Math.ceil((e.lockedUntil - Date.now()) / 1000);
}

/**
 * Count a failure; lock for 15 minutes at `max` failures and escalate to 60 minutes
 * at `2 * max` failures inside the active window.
 */
export async function recordFailure(scope: string, id: string, max: number): Promise<number> {
  const key = keyFor(scope, id);
  const atomic = await pgRecordFailureAtomic(key, max);
  if (atomic !== null) return atomic;

  // Fallback (migration 16 not run yet, or no Supabase): read, add 1, write back.
  const now = Date.now();
  const pgEntry = await pgGetFailure(key);
  let e = pgEntry === "unavailable" ? await kvGet<FailureEntry>(key) : pgEntry;

  if (!e || (now - e.first > FAILURE_WINDOW_MS && e.lockedUntil <= now)) {
    e = { count: 0, first: now, lockedUntil: 0 };
  }
  e.count += 1;
  if (e.count >= max * 2) {
    e.lockedUntil = now + ESCALATED_LOCKOUT_MS;
  } else if (e.count >= max) {
    e.lockedUntil = now + BASE_LOCKOUT_MS;
  }

  const savedInPg = await pgSetFailure(key, e);
  if (!savedInPg) {
    await kvSet(key, e);
  }
  return e.count;
}

export async function clearFailures(scope: string, id: string): Promise<void> {
  const key = keyFor(scope, id);
  const deletedInPg = await pgDeleteFailure(key);
  if (!deletedInPg) {
    await kvDelete(key);
  }
}

/** Persist a privacy-safe security audit record (never throws so it cannot disrupt auth flow). */
export async function logSecurityEvent(
  eventType: string,
  actor: string,
  ip: string,
  detail: string
): Promise<void> {
  if (!USE_SUPABASE || auditTableAvailable === false) return;
  try {
    const res = await fetch(`${supabaseUrl()}/rest/v1/security_audit_logs`, {
      method: "POST",
      headers: supabaseHeaders({
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      }),
      body: JSON.stringify({
        event_type: eventType.slice(0, 64),
        actor: actor.slice(0, 160),
        ip_hash: hashIdentifier(ip),
        detail: detail.slice(0, 500),
      }),
      cache: "no-store",
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      if (res.status === 404 || txt.includes("PGRST205") || txt.includes("does not exist")) {
        auditTableAvailable = false;
      }
      return;
    }
    auditTableAvailable = true;
  } catch {
    // Non-blocking audit logging
  }
}
