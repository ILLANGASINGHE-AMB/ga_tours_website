import fs from "fs";
import path from "path";
import crypto from "crypto";
import { IS_SERVERLESS, MEDIA_BUCKET, StorageNotConfiguredError, USE_SUPABASE, supabaseHeaders, supabaseUrl } from "@/lib/backend";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const MEDIA_NAME_RE = /^[a-f0-9]{16}\.(jpg|png|webp)$/;

export const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

const UPLOADS_DIR = path.join(process.cwd(), "uploads");

/** Detect the real format from file bytes; never trust the client-supplied type or name. */
export function sniffImageExt(buf: Buffer): "jpg" | "png" | "webp" | null {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.length > 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

/**
 * Store an uploaded image and return the address the site should use for it.
 * Supabase Storage: a public https address. Local development: /api/media/<name>.
 */
export async function saveUpload(buf: Buffer): Promise<string> {
  const ext = sniffImageExt(buf);
  if (!ext) throw new Error("Only JPG, PNG or WebP images are allowed.");
  if (buf.length > MAX_UPLOAD_BYTES) throw new Error("Image is larger than 8 MB.");
  const name = `${crypto.randomBytes(8).toString("hex")}.${ext}`;

  if (USE_SUPABASE) {
    const res = await fetch(`${supabaseUrl()}/storage/v1/object/${MEDIA_BUCKET}/${name}`, {
      method: "POST",
      headers: supabaseHeaders({ "Content-Type": MIME_BY_EXT[ext], "x-upsert": "false", "Cache-Control": "max-age=31536000" }),
      body: new Uint8Array(buf),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Photo upload failed (${res.status}).`);
    return `${supabaseUrl()}/storage/v1/object/public/${MEDIA_BUCKET}/${name}`;
  }
  if (IS_SERVERLESS) throw new StorageNotConfiguredError();

  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.writeFileSync(path.join(UPLOADS_DIR, name), buf);
  return `/api/media/${name}`;
}

/** Local-development files only. Supabase photos are served directly from Supabase. */
export function readUpload(name: string): Buffer | null {
  if (!MEDIA_NAME_RE.test(name)) return null;
  const file = path.join(UPLOADS_DIR, name);
  return fs.existsSync(file) ? fs.readFileSync(file) : null;
}

/** Extract the managed upload filename from a Supabase Storage public URL or local /api/media/ URL. */
export function extractMediaName(url: string): string | null {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  const supaPrefix = USE_SUPABASE ? `${supabaseUrl()}/storage/v1/object/public/${MEDIA_BUCKET}/` : null;
  let candidate: string | null = null;
  if (supaPrefix && trimmed.startsWith(supaPrefix)) {
    candidate = trimmed.slice(supaPrefix.length).split("?")[0];
  } else if (trimmed.startsWith("/api/media/")) {
    candidate = trimmed.slice("/api/media/".length).split("?")[0];
  }
  return candidate && MEDIA_NAME_RE.test(candidate) ? candidate : null;
}

/** Recursively collect every managed upload filename referenced anywhere inside a database snapshot. */
export function collectMediaNames(value: unknown, out = new Set<string>()): Set<string> {
  if (typeof value === "string") {
    const name = extractMediaName(value);
    if (name) out.add(name);
    return out;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectMediaNames(item, out);
    return out;
  }
  if (value && typeof value === "object") {
    for (const v of Object.values(value)) collectMediaNames(v, out);
  }
  return out;
}

/**
 * Permanently delete managed upload files from Supabase Storage (or local uploads/ in dev).
 * Never throws so a storage hiccup cannot roll back or block an admin database save.
 */
export async function deleteUploads(names: Iterable<string>): Promise<string[]> {
  const valid = [...new Set([...names].filter((n) => MEDIA_NAME_RE.test(n)))];
  if (valid.length === 0) return [];

  if (USE_SUPABASE) {
    const deleted: string[] = [];
    for (let i = 0; i < valid.length; i += 100) {
      const prefixes = valid.slice(i, i + 100);
      try {
        const res = await fetch(`${supabaseUrl()}/storage/v1/object/${MEDIA_BUCKET}`, {
          method: "DELETE",
          headers: supabaseHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ prefixes }),
          cache: "no-store",
        });
        if (!res.ok) {
          console.error(`Supabase storage delete failed (${res.status}) for`, prefixes);
          continue;
        }
        deleted.push(...prefixes);
      } catch (err) {
        console.error("Supabase storage delete error:", err);
      }
    }
    return deleted;
  }

  if (IS_SERVERLESS) return [];

  const deleted: string[] = [];
  for (const name of valid) {
    const file = path.join(UPLOADS_DIR, name);
    try {
      if (fs.existsSync(file)) {
        fs.unlinkSync(file);
        deleted.push(name);
      }
    } catch (err) {
      console.error(`Local upload delete error for ${name}:`, err);
    }
  }
  return deleted;
}

/** Delete any managed upload filenames that existed in `before` and are no longer referenced anywhere in `after`. */
export async function cleanupRemovedUploads(before: Set<string>, afterValue: unknown): Promise<string[]> {
  if (before.size === 0) return [];
  const after = collectMediaNames(afterValue);
  const removed = [...before].filter((name) => !after.has(name));
  if (removed.length === 0) return [];
  return deleteUploads(removed);
}
