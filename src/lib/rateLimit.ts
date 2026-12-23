import crypto from "crypto";
import { kvDelete, kvGet, kvSet } from "@/lib/backend";

interface Entry {
  count: number;
  first: number;
  lockedUntil: number;
}

const WINDOW_MS = 15 * 60 * 1000;

const keyFor = (scope: string, id: string) =>
  `rl:${scope}:${crypto.createHash("sha256").update(id).digest("hex").slice(0, 24)}`;

/** Seconds the caller must wait, or 0 if allowed. */
export async function retryAfter(scope: string, id: string): Promise<number> {
  const e = await kvGet<Entry>(keyFor(scope, id));
  if (!e || !e.lockedUntil || e.lockedUntil <= Date.now()) return 0;
  return Math.ceil((e.lockedUntil - Date.now()) / 1000);
}

/** Count a failure; lock for 15 minutes once `max` failures happen inside the window. */
export async function recordFailure(scope: string, id: string, max: number): Promise<void> {
  const key = keyFor(scope, id);
  const now = Date.now();
  let e = await kvGet<Entry>(key);
  if (!e || now - e.first > WINDOW_MS) e = { count: 0, first: now, lockedUntil: 0 };
  e.count += 1;
  if (e.count >= max) e.lockedUntil = now + WINDOW_MS;
  await kvSet(key, e);
}

export async function clearFailures(scope: string, id: string): Promise<void> {
  await kvDelete(keyFor(scope, id));
}

export function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  return (fwd ? fwd.split(",")[0].trim() : request.headers.get("x-real-ip")) || "unknown";
}
