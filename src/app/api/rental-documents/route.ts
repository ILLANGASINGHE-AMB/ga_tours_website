import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  MAX_NIC_UPLOAD_BYTES,
  buildShortNicUrl,
  savePrivateRentalDoc,
  verifyAndSignSupabaseDoc,
} from "@/lib/rentalDocs";
import {
  createCustomerRecord,
  getRentalDocSettings,
} from "@/lib/customerRecords";
import { checkRateLimit, clientIp, rateLimitHeaders } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet",
};

function requestOrigin(request: Request): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  try {
    return new URL(request.url).origin;
  } catch {
    return "";
  }
}

function cleanStr(val: unknown, max: number): string {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, max);
}

function cleanService(raw: unknown): string {
  const s = cleanStr(raw, 80).toLowerCase();
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) ? s : "rent-a-car";
}

interface RentalMetaInput {
  reference?: unknown;
  service?: unknown;
  vehicleId?: unknown;
  vehicleName?: unknown;
  customerName?: unknown;
  nicNumber?: unknown;
  phone?: unknown;
  address?: unknown;
  email?: unknown;
  pickupDate?: unknown;
  returnDate?: unknown;
  pickupTime?: unknown;
  pickupLocation?: unknown;
  specialNotes?: unknown;
  estimatedTotal?: unknown;
  customerType?: unknown;
  nicFrontPath?: unknown;
  nicBackPath?: unknown;
}

export async function POST(request: Request) {
  const ip = clientIp(request);
  const limit = checkRateLimit("rental_docs_upload", ip, {
    limit: 12,
    windowMs: 15 * 60 * 1000,
  });

  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many document uploads. Please wait a few minutes and try again." },
      { status: 429, headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  }

  try {
    const contentType = request.headers.get("content-type") || "";
    const settings = await getRentalDocSettings();
    const ttlSeconds = settings.nicExpiryHours * 3600;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlSeconds * 1000).toISOString();

    let nicFrontPath = "";
    let nicBackPath = "";
    let nicFrontUrl = "";
    let nicBackUrl = "";
    let meta: RentalMetaInput = {};

    if (contentType.includes("application/json")) {
      // Direct-to-Supabase finalized upload: verify real PNG/JPEG magic bytes & mint signed URLs
      meta = (await request.json()) as RentalMetaInput;
      nicFrontPath = cleanStr(meta.nicFrontPath, 240);
      nicBackPath = cleanStr(meta.nicBackPath, 240);

      if (!nicFrontPath || !nicBackPath) {
        return NextResponse.json(
          { error: "Both NIC Front and NIC Back uploads are required." },
          { status: 400, headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limit) } }
        );
      }

      [nicFrontUrl, nicBackUrl] = await Promise.all([
        verifyAndSignSupabaseDoc(nicFrontPath, ttlSeconds),
        verifyAndSignSupabaseDoc(nicBackPath, ttlSeconds),
      ]);
    } else {
      // Fallback / local development multipart upload
      const form = await request.formData();
      const front = form.get("nicFront");
      const back = form.get("nicBack");

      if (!(front instanceof File) || !(back instanceof File)) {
        return NextResponse.json(
          { error: "Please upload both NIC Front and NIC Back photos (PNG or JPEG)." },
          { status: 400, headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limit) } }
        );
      }

      if (front.size > MAX_NIC_UPLOAD_BYTES || back.size > MAX_NIC_UPLOAD_BYTES) {
        return NextResponse.json(
          { error: "Each NIC photo must be 5 MB or smaller." },
          { status: 413, headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limit) } }
        );
      }

      const origin = requestOrigin(request);
      const [frontBuf, backBuf] = await Promise.all([
        front.arrayBuffer().then((ab) => Buffer.from(ab)),
        back.arrayBuffer().then((ab) => Buffer.from(ab)),
      ]);

      const [savedFront, savedBack] = await Promise.all([
        savePrivateRentalDoc(frontBuf, "front", origin, ttlSeconds),
        savePrivateRentalDoc(backBuf, "back", origin, ttlSeconds),
      ]);

      nicFrontPath = savedFront.objectPath;
      nicBackPath = savedBack.objectPath;
      nicFrontUrl = savedFront.signedUrl;
      nicBackUrl = savedBack.signedUrl;

      meta = {
        reference: form.get("reference"),
        service: form.get("service"),
        vehicleId: form.get("vehicleId"),
        vehicleName: form.get("vehicleName"),
        customerName: form.get("customerName"),
        nicNumber: form.get("nicNumber"),
        phone: form.get("phone"),
        address: form.get("address"),
        email: form.get("email"),
        pickupDate: form.get("pickupDate"),
        returnDate: form.get("returnDate"),
        pickupTime: form.get("pickupTime"),
        pickupLocation: form.get("pickupLocation"),
        specialNotes: form.get("specialNotes"),
        estimatedTotal: form.get("estimatedTotal"),
        customerType: form.get("customerType"),
      };
    }

    const customerType =
      cleanStr(meta.customerType, 20).toLowerCase() === "foreign" ? "foreign" : "local";

    const recordId = crypto.randomBytes(5).toString("hex");
    await createCustomerRecord({
      id: recordId,
      reference: cleanStr(meta.reference, 60),
      service: cleanService(meta.service),
      vehicleId: cleanStr(meta.vehicleId, 80),
      vehicleName: cleanStr(meta.vehicleName, 120),
      customerName: cleanStr(meta.customerName, 120) || "Customer",
      nicNumber: cleanStr(meta.nicNumber, 60),
      phone: cleanStr(meta.phone, 50),
      address: cleanStr(meta.address, 300),
      email: cleanStr(meta.email, 160),
      pickupDate: cleanStr(meta.pickupDate, 40),
      returnDate: cleanStr(meta.returnDate, 40),
      pickupTime: cleanStr(meta.pickupTime, 20),
      pickupLocation: cleanStr(meta.pickupLocation, 200),
      specialNotes: cleanStr(meta.specialNotes, 1500),
      estimatedTotal: cleanStr(meta.estimatedTotal, 60),
      customerType,
      nicFrontPath,
      nicBackPath,
      nicExpiresAt: expiresAt,
      createdAt: now.toISOString(),
    });

    const origin = requestOrigin(request);
    const shortFrontUrl = origin ? buildShortNicUrl(origin, recordId, "front") : nicFrontUrl;
    const shortBackUrl = origin ? buildShortNicUrl(origin, recordId, "back") : nicBackUrl;

    return NextResponse.json(
      {
        recordId,
        nicFrontUrl: shortFrontUrl,
        nicBackUrl: shortBackUrl,
        expiresInHours: settings.nicExpiryHours,
        expiresAt,
      },
      { status: 201, headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  } catch (err) {
    const message =
      err instanceof Error &&
      /PNG or JPEG|5 MB|empty|not configured|verified|Invalid NIC/i.test(err.message)
        ? err.message
        : "Could not upload NIC photos. Please try again.";
    return NextResponse.json(
      { error: message },
      { status: 400, headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  }
}
