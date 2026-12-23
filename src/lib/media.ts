import fs from "fs";
import path from "path";
import crypto from "crypto";
import { UPLOADS_DIR } from "@/lib/store";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const MEDIA_NAME_RE = /^[a-f0-9]{16}\.(jpg|png|webp)$/;

export const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/** Detect the real format from file bytes; never trust the client-supplied type or name. */
export function sniffImageExt(buf: Buffer): "jpg" | "png" | "webp" | null {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.length > 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

export function saveUpload(buf: Buffer): string {
  const ext = sniffImageExt(buf);
  if (!ext) throw new Error("Only JPG, PNG or WebP images are allowed.");
  if (buf.length > MAX_UPLOAD_BYTES) throw new Error("Image is larger than 8 MB.");
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const name = `${crypto.randomBytes(8).toString("hex")}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, name), buf);
  return `/api/media/${name}`;
}

export function readUpload(name: string): Buffer | null {
  if (!MEDIA_NAME_RE.test(name)) return null;
  const file = path.join(UPLOADS_DIR, name);
  return fs.existsSync(file) ? fs.readFileSync(file) : null;
}
