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
