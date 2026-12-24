import crypto from "crypto";
import fs from "fs";
import path from "path";
import {
  IS_SERVERLESS,
  StorageNotConfiguredError,
  USE_SUPABASE,
  supabaseHeaders,
  supabaseUrl,
} from "@/lib/backend";

export const RENTAL_DOCS_BUCKET = process.env.SUPABASE_RENTAL_DOCS_BUCKET || "rental-ids";
export const MAX_NIC_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB per NIC image
export const DEFAULT_NIC_EXPIRY_HOURS = 168; // 7 days
export const MIN_NIC_EXPIRY_HOURS = 1;
export const MAX_NIC_EXPIRY_HOURS = 8760; // 365 days

export const RENTAL_DOC_NAME_RE = /^[a-f0-9]{24}-(front|back)\.(jpg|png)$/;
export const RENTAL_DOC_PATH_RE = /^(\d{4}-\d{2}\/)?[a-f0-9]{24}-(front|back)\.(jpg|png)$/;

export const NIC_MIME_BY_EXT: Record<"jpg" | "png", string> = {
  jpg: "image/jpeg",
  png: "image/png",
};

const LOCAL_RENTAL_DOCS_DIR = path.join(process.cwd(), "uploads", "rental-ids");
const DEV_SIGNING_SECRET = "ga-tours-local-dev-rental-doc-secret-not-for-production";

function signingSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("Signing secret is not configured.");
  }
  return DEV_SIGNING_SECRET;
}

export function clampExpiryHours(raw: unknown): number {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n)) return DEFAULT_NIC_EXPIRY_HOURS;
  return Math.min(MAX_NIC_EXPIRY_HOURS, Math.max(MIN_NIC_EXPIRY_HOURS, n));
}

export function formatExpiryDuration(hours: number): string {
  const h = clampExpiryHours(hours);
  if (h % 24 === 0) {
    const days = h / 24;
    return days === 1 ? "1 day" : `${days} days`;
  }
  return h === 1 ? "1 hour" : `${h} hours`;
}

/** Detect real JPEG or PNG format from magic bytes; never trust client MIME or extension. */
export function sniffNicImageExt(buf: Buffer): "jpg" | "png" | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "jpg";
  }
  if (
    buf.length > 8 &&
    buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return "png";
  }
  return null;
}

export function signLocalRentalDoc(name: string, expUnixSec: number): string {
  return crypto
    .createHmac("sha256", signingSecret())
    .update(`rental-doc:${name}:${expUnixSec}`)
    .digest("base64url");
}

/** Short 96-bit HMAC token for branded /nic/<id>/<side>?k=<token> WhatsApp links. */
export function signShortNicLink(recordId: string, side: "front" | "back"): string {
  return crypto
    .createHmac("sha256", signingSecret())
    .update(`short-nic:${recordId}:${side}`)
    .digest("base64url")
    .slice(0, 16);
}

export function verifyShortNicLink(
  recordId: string,
  side: "front" | "back",
  token: string | null
): boolean {
  if (!recordId || recordId.length > 80 || !token || token.length !== 16) return false;
  const expected = signShortNicLink(recordId, side);
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function buildShortNicUrl(
  origin: string,
  recordId: string,
  side: "front" | "back"
): string {
  const cleanOrigin = origin.replace(/\/+$/, "");
  const token = signShortNicLink(recordId, side);
  return `${cleanOrigin}/nic/${encodeURIComponent(recordId)}/${side}?k=${token}`;
}

export function verifyLocalRentalDocSignature(
  name: string,
  expRaw: string | null,
  sigRaw: string | null
): boolean {
  if (!RENTAL_DOC_NAME_RE.test(name) || !expRaw || !sigRaw) return false;
  const exp = Number(expRaw);
  if (!Number.isInteger(exp) || exp <= Math.floor(Date.now() / 1000)) return false;
  const expected = signLocalRentalDoc(name, exp);
  const a = Buffer.from(sigRaw);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function readLocalRentalDoc(name: string): Buffer | null {
  const baseName = path.basename(name);
  if (!RENTAL_DOC_NAME_RE.test(baseName)) return null;
  const file = path.join(LOCAL_RENTAL_DOCS_DIR, baseName);
  return fs.existsSync(file) ? fs.readFileSync(file) : null;
}

async function ensurePrivateBucketExists(): Promise<void> {
  const res = await fetch(`${supabaseUrl()}/storage/v1/bucket`, {
    method: "POST",
    headers: supabaseHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      id: RENTAL_DOCS_BUCKET,
      name: RENTAL_DOCS_BUCKET,
      public: false,
      file_size_limit: MAX_NIC_UPLOAD_BYTES,
      allowed_mime_types: ["image/jpeg", "image/png"],
    }),
    cache: "no-store",
  });
  if (!res.ok && res.status !== 409) {
    const body = await res.text().catch(() => "");
    if (!/already exists/i.test(body)) {
      throw new Error(`Could not initialize private ID storage bucket (${res.status}).`);
    }
  }
}

async function signSupabaseObject(objectPath: string, ttlSeconds: number): Promise<string> {
  const signRes = await fetch(
    `${supabaseUrl()}/storage/v1/object/sign/${RENTAL_DOCS_BUCKET}/${objectPath}`,
    {
      method: "POST",
      headers: supabaseHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ expiresIn: Math.max(60, Math.round(ttlSeconds)) }),
      cache: "no-store",
    }
  );
  if (!signRes.ok) {
    throw new Error(`Could not create secure ID link (${signRes.status}).`);
  }

  const signData = (await signRes.json()) as { signedURL?: string; signedUrl?: string };
  const raw = signData.signedURL || signData.signedUrl;
  if (!raw) {
    throw new Error("Secure ID link response was empty.");
  }

  if (raw.startsWith("http://") || raw.startsWith("https://")) {
    return raw;
  }
  const normalized = raw.startsWith("/") ? raw : `/${raw}`;
  if (normalized.startsWith("/storage/v1/")) {
    return `${supabaseUrl()}${normalized}`;
  }
  return `${supabaseUrl()}/storage/v1${normalized}`;
}

async function uploadToSupabasePrivateBucket(
  objectPath: string,
  buf: Buffer,
  contentType: string,
  ttlSeconds: number
): Promise<string> {
  const uploadOnce = () =>
    fetch(`${supabaseUrl()}/storage/v1/object/${RENTAL_DOCS_BUCKET}/${objectPath}`, {
      method: "POST",
      headers: supabaseHeaders({
        "Content-Type": contentType,
        "x-upsert": "false",
        "Cache-Control": "private, max-age=3600",
      }),
      body: new Uint8Array(buf),
      cache: "no-store",
    });

  let uploadRes = await uploadOnce();
  if (!uploadRes.ok) {
    const errBody = await uploadRes.text().catch(() => "");
    if (uploadRes.status === 404 || /bucket not found/i.test(errBody)) {
      await ensurePrivateBucketExists();
      uploadRes = await uploadOnce();
    } else {
      throw new Error(`Private ID upload failed (${uploadRes.status}).`);
    }
  }

  if (!uploadRes.ok) {
    throw new Error(`Private ID upload failed (${uploadRes.status}).`);
  }

  return signSupabaseObject(objectPath, ttlSeconds);
}

export interface SignedUploadSlot {
  objectPath: string;
  uploadUrl: string;
  contentType: string;
}

/**
 * Mint a single-use Supabase Storage signed upload URL so the browser can upload
 * NIC images directly to the private bucket without hitting Vercel's 4.5 MB body limit.
 */
export async function createSupabaseUploadSlot(
  side: "front" | "back",
  ext: "jpg" | "png"
): Promise<SignedUploadSlot> {
  if (!USE_SUPABASE) {
    throw new StorageNotConfiguredError();
  }

  const now = new Date();
  const ym = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const token = crypto.randomBytes(12).toString("hex");
  const objectPath = `${ym}/${token}-${side}.${ext}`;

  const requestSlot = () =>
    fetch(`${supabaseUrl()}/storage/v1/object/upload/sign/${RENTAL_DOCS_BUCKET}/${objectPath}`, {
      method: "POST",
      headers: supabaseHeaders({ "x-upsert": "false" }),
      cache: "no-store",
    });

  let res = await requestSlot();
  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    if (res.status === 404 || /bucket not found/i.test(errBody)) {
      await ensurePrivateBucketExists();
      res = await requestSlot();
    } else {
      throw new Error(`Could not prepare NIC upload (${res.status}).`);
    }
  }
  if (!res.ok) {
    throw new Error(`Could not prepare NIC upload (${res.status}).`);
  }

  const data = (await res.json()) as { url?: string; token?: string };
  let uploadUrl = "";
  if (data.url) {
    if (data.url.startsWith("http://") || data.url.startsWith("https://")) {
      uploadUrl = data.url;
    } else {
      const normalized = data.url.startsWith("/") ? data.url : `/${data.url}`;
      uploadUrl = normalized.startsWith("/storage/v1/")
        ? `${supabaseUrl()}${normalized}`
        : `${supabaseUrl()}/storage/v1${normalized}`;
    }
  } else if (data.token) {
    uploadUrl = `${supabaseUrl()}/storage/v1/object/upload/sign/${RENTAL_DOCS_BUCKET}/${objectPath}?token=${encodeURIComponent(data.token)}`;
  }

  if (!uploadUrl) {
    throw new Error("Signed upload URL response was empty.");
  }

  return {
    objectPath,
    uploadUrl,
    contentType: NIC_MIME_BY_EXT[ext],
  };
}

/**
 * Verify a directly uploaded NIC object in Supabase private storage (via a tiny 12-byte
 * magic-byte check) and mint an expiring signed viewing URL for WhatsApp.
 */
export async function verifyAndSignSupabaseDoc(
  objectPath: string,
  ttlSeconds: number
): Promise<string> {
  if (!USE_SUPABASE) {
    throw new StorageNotConfiguredError();
  }
  if (!objectPath || !RENTAL_DOC_PATH_RE.test(objectPath)) {
    throw new Error("Invalid NIC document path.");
  }

  const headRes = await fetch(
    `${supabaseUrl()}/storage/v1/object/authenticated/${RENTAL_DOCS_BUCKET}/${objectPath}`,
    {
      headers: supabaseHeaders({ Range: "bytes=0-11" }),
      cache: "no-store",
    }
  );
  if (!headRes.ok) {
    throw new Error("Uploaded NIC photo could not be verified. Please try uploading again.");
  }

  const magicBuf = Buffer.from(await headRes.arrayBuffer());
  const detected = sniffNicImageExt(magicBuf);
  if (!detected) {
    await deletePrivateRentalDocs([objectPath]);
    throw new Error("NIC photos must be PNG or JPEG images only.");
  }

  return signSupabaseObject(objectPath, ttlSeconds);
}

export interface SavedPrivateDoc {
  /** Private storage object path (Supabase bucket path or local filename). */
  objectPath: string;
  /** Time-limited signed URL for sharing in WhatsApp. */
  signedUrl: string;
}

/**
 * Validate and store a private NIC verification photo (PNG or JPEG only, max 5 MB)
 * and return its private storage path plus an expiring signed URL.
 */
export async function savePrivateRentalDoc(
  buf: Buffer,
  side: "front" | "back",
  origin: string,
  ttlSeconds: number = DEFAULT_NIC_EXPIRY_HOURS * 3600
): Promise<SavedPrivateDoc> {
  if (buf.length === 0) {
    throw new Error("NIC image file is empty.");
  }
  if (buf.length > MAX_NIC_UPLOAD_BYTES) {
    throw new Error("Each NIC photo must be 5 MB or smaller.");
  }
  const ext = sniffNicImageExt(buf);
  if (!ext) {
    throw new Error("NIC photos must be PNG or JPEG images only.");
  }

  const token = crypto.randomBytes(12).toString("hex");
  const fileName = `${token}-${side}.${ext}`;

  if (USE_SUPABASE) {
    const now = new Date();
    const ym = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
    const objectPath = `${ym}/${fileName}`;
    const signedUrl = await uploadToSupabasePrivateBucket(
      objectPath,
      buf,
      NIC_MIME_BY_EXT[ext],
      ttlSeconds
    );
    return { objectPath, signedUrl };
  }

  if (IS_SERVERLESS) {
    throw new StorageNotConfiguredError();
  }

  fs.mkdirSync(LOCAL_RENTAL_DOCS_DIR, { recursive: true });
  fs.writeFileSync(path.join(LOCAL_RENTAL_DOCS_DIR, fileName), buf);

  const exp = Math.floor(Date.now() / 1000) + Math.max(60, Math.round(ttlSeconds));
  const sig = signLocalRentalDoc(fileName, exp);
  const cleanOrigin = origin.replace(/\/+$/, "");
  return {
    objectPath: fileName,
    signedUrl: `${cleanOrigin}/api/rental-documents/${fileName}?exp=${exp}&sig=${encodeURIComponent(sig)}`,
  };
}

/**
 * Admin-only server read of a private NIC photo (always works for authenticated admins
 * regardless of whether the customer's shared WhatsApp link has expired).
 */
export async function readPrivateRentalDoc(
  objectPath: string
): Promise<{ data: Buffer; contentType: string; ext: "jpg" | "png" } | null> {
  if (!objectPath || !RENTAL_DOC_PATH_RE.test(objectPath)) return null;
  const ext: "jpg" | "png" = objectPath.endsWith(".png") ? "png" : "jpg";
  const contentType = NIC_MIME_BY_EXT[ext];

  if (USE_SUPABASE) {
    const res = await fetch(
      `${supabaseUrl()}/storage/v1/object/authenticated/${RENTAL_DOCS_BUCKET}/${objectPath}`,
      {
        headers: supabaseHeaders(),
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    return { data: Buffer.from(arr), contentType, ext };
  }

  const localBuf = readLocalRentalDoc(objectPath);
  if (!localBuf) return null;
  return { data: localBuf, contentType, ext };
}

/** Permanently remove private NIC photos from Supabase Storage or local uploads. */
export async function deletePrivateRentalDocs(objectPaths: Iterable<string>): Promise<string[]> {
  const valid = [...new Set([...objectPaths].filter((p) => RENTAL_DOC_PATH_RE.test(p)))];
  if (valid.length === 0) return [];

  if (USE_SUPABASE) {
    const deleted: string[] = [];
    for (let i = 0; i < valid.length; i += 100) {
      const prefixes = valid.slice(i, i + 100);
      try {
        const res = await fetch(`${supabaseUrl()}/storage/v1/object/${RENTAL_DOCS_BUCKET}`, {
          method: "DELETE",
          headers: supabaseHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ prefixes }),
          cache: "no-store",
        });
        if (res.ok) deleted.push(...prefixes);
      } catch (err) {
        console.error("Private NIC storage delete error:", err);
      }
    }
    return deleted;
  }

  if (IS_SERVERLESS) return [];

  const deleted: string[] = [];
  for (const p of valid) {
    const baseName = path.basename(p);
    if (!RENTAL_DOC_NAME_RE.test(baseName)) continue;
    const file = path.join(LOCAL_RENTAL_DOCS_DIR, baseName);
    try {
      if (fs.existsSync(file)) {
        fs.unlinkSync(file);
        deleted.push(p);
      }
    } catch (err) {
      console.error(`Local NIC delete error for ${baseName}:`, err);
    }
  }
  return deleted;
}
