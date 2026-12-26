import fs from "fs";
import path from "path";
import { revalidateTag } from "next/cache";

function safeRevalidateTag(tag: string) {
  try {
    revalidateTag(tag);
  } catch {
    // Ignore outside Next.js request/server-action context (e.g. CLI migration scripts).
  }
}

/**
 * Where the site's data lives.
 *
 * - Supabase (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY set): a Postgres table `site_data` holding one
 *   JSON document per key. Used on Vercel.
 * - Local file (data/db.json): used when you run the site on your own computer without Supabase.
 *
 * The service-role key is a server-only secret. It is only ever read here, on the server.
 */

const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

export const USE_SUPABASE = Boolean(SUPABASE_URL && SERVICE_KEY);
export const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
export const MEDIA_BUCKET = process.env.SUPABASE_MEDIA_BUCKET || "media";
export const MAIN_KEY = "main";

const TABLE = "site_data";

export function supabaseHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, ...extra };
}

export function supabaseUrl(): string {
  return SUPABASE_URL;
}

export class StorageNotConfiguredError extends Error {
  constructor() {
    super(
      "Cloud storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the Vercel project settings."
    );
  }
}

/* ---------- Local file backend (development) ---------- */

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "db.json");
const memory = new Map<string, unknown>();

const KV_TTL_MS = 60_000;
const kvCache = new Map<string, { value: unknown; expiresAt: number }>();

export function invalidateKvCache(key?: string) {
  if (key) kvCache.delete(key);
  else kvCache.clear();
}

function fileGet<T>(key: string): T | null {
  if (key === MAIN_KEY) {
    if (!fs.existsSync(DB_PATH)) return null;
    return JSON.parse(fs.readFileSync(DB_PATH, "utf8")) as T;
  }
  return (memory.get(key) as T | undefined) ?? null;
}

function fileSet(key: string, value: unknown) {
  if (key !== MAIN_KEY) {
    memory.set(key, value);
    return;
  }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), "utf8");
  fs.renameSync(tmp, DB_PATH);
}

/* ---------- Public API ---------- */

export async function kvGet<T>(key: string, opts?: { fresh?: boolean }): Promise<T | null> {
  // Only use the in-process Map cache for local file dev; on Supabase rely on Next.js's shared
  // Data Cache (tagged "site-data") so revalidateTag clears every serverless instance instantly.
  if (!USE_SUPABASE && !opts?.fresh && key === MAIN_KEY) {
    const cached = kvCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value as T;
    }
  }
  let result: T | null = null;
  if (USE_SUPABASE) {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/${TABLE}?key=eq.${encodeURIComponent(key)}&select=value`,
      opts?.fresh
        ? { headers: supabaseHeaders(), cache: "no-store" }
        : { headers: supabaseHeaders(), next: { revalidate: 60, tags: ["site-data"] } }
    );
    if (!res.ok) throw new Error(`Database read failed (${res.status}).`);
    const rows = (await res.json()) as { value: T }[];
    result = rows[0]?.value ?? null;
  } else if (IS_SERVERLESS) {
    result = (memory.get(key) as T | undefined) ?? null;
  } else {
    result = fileGet<T>(key);
  }
  if (!USE_SUPABASE && key === MAIN_KEY && result !== null) {
    kvCache.set(key, { value: result, expiresAt: Date.now() + KV_TTL_MS });
  }
  return result;
}

async function supabaseWrite(key: string, value: unknown, ifMissing: boolean) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${TABLE}?on_conflict=key`, {
    method: "POST",
    headers: supabaseHeaders({
      "Content-Type": "application/json",
      Prefer: `resolution=${ifMissing ? "ignore" : "merge"}-duplicates,return=minimal`,
    }),
    body: JSON.stringify({ key, value, updated_at: new Date().toISOString() }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Database write failed (${res.status}).`);
}

export async function kvSet(key: string, value: unknown): Promise<void> {
  invalidateKvCache(key);
  if (USE_SUPABASE) {
    await supabaseWrite(key, value, false);
    safeRevalidateTag("site-data");
    return;
  }
  if (IS_SERVERLESS) {
    // Rate-limit counters may live in memory; real content must not silently vanish.
    if (key === MAIN_KEY) throw new StorageNotConfiguredError();
    memory.set(key, value);
    return;
  }
  fileSet(key, value);
  safeRevalidateTag("site-data");
}

/* ---------- Versioned read + compare-and-set (Supabase) ---------- */

export interface Versioned<T> {
  value: T | null;
  /** The row's updated_at exactly as stored; null if the row has none or does not exist. */
  version: string | null;
}

/** Uncached read of a value together with its version, for a later kvCompareAndSet. */
export async function kvGetVersioned<T>(key: string): Promise<Versioned<T>> {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/${TABLE}?key=eq.${encodeURIComponent(key)}&select=value,updated_at`,
    { headers: supabaseHeaders(), cache: "no-store" }
  );
  if (!res.ok) throw new Error(`Database read failed (${res.status}).`);
  const rows = (await res.json()) as { value: T; updated_at: string | null }[];
  return { value: rows[0]?.value ?? null, version: rows[0]?.updated_at ?? null };
}

/**
 * Write `value` only if nobody has written the row since `version` was read.
 * Returns false when another request wrote first: re-read, re-apply the change and try again.
 */
export async function kvCompareAndSet(key: string, value: unknown, version: string | null): Promise<boolean> {
  // The new version must differ from the old one even if both writes land in the same millisecond.
  const prevMs = version ? Date.parse(version) : NaN;
  const nextMs = Math.max(Date.now(), Number.isFinite(prevMs) ? prevMs + 1 : 0);
  const versionFilter =
    version === null ? "updated_at=is.null" : `updated_at=eq.${encodeURIComponent(version)}`;

  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/${TABLE}?key=eq.${encodeURIComponent(key)}&${versionFilter}&select=key`,
    {
      method: "PATCH",
      headers: supabaseHeaders({ "Content-Type": "application/json", Prefer: "return=representation" }),
      body: JSON.stringify({ value, updated_at: new Date(nextMs).toISOString() }),
      cache: "no-store",
    }
  );
  if (!res.ok) throw new Error(`Database write failed (${res.status}).`);
  const rows = (await res.json()) as unknown[];
  if (rows.length === 0) return false;
  invalidateKvCache(key);
  safeRevalidateTag("site-data");
  return true;
}

/** Write only if the key does not exist yet (safe against two first-time visitors racing). */
export async function kvInsertIfMissing(key: string, value: unknown): Promise<void> {
  invalidateKvCache(key);
  if (USE_SUPABASE) {
    await supabaseWrite(key, value, true);
    safeRevalidateTag("site-data");
    return;
  }
  if (IS_SERVERLESS) throw new StorageNotConfiguredError();
  if (fileGet(key) === null) fileSet(key, value);
  safeRevalidateTag("site-data");
}

export async function kvDelete(key: string): Promise<void> {
  invalidateKvCache(key);
  if (USE_SUPABASE) {
    await fetch(`${SUPABASE_URL}/rest/v1/${TABLE}?key=eq.${encodeURIComponent(key)}`, {
      method: "DELETE",
      headers: supabaseHeaders(),
      cache: "no-store",
    });
    safeRevalidateTag("site-data");
    return;
  }
  memory.delete(key);
  safeRevalidateTag("site-data");
}
