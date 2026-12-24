import { NextResponse } from "next/server";
import {
  MAX_NIC_UPLOAD_BYTES,
  savePrivateRentalDoc,
} from "@/lib/rentalDocs";
import {
  createCustomerRecord,
  getRentalDocSettings,
} from "@/lib/customerRecords";
import { checkRateLimit, clientIp, rateLimitHeaders } from "@/lib/rateLimit";
import { generateId } from "@/lib/utils";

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

function readStr(form: FormData, key: string, max: number): string {
  const val = form.get(key);
  if (typeof val !== "string") return "";
  return val.trim().slice(0, max);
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

    const settings = await getRentalDocSettings();
    const ttlSeconds = settings.nicExpiryHours * 3600;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlSeconds * 1000).toISOString();

    const origin = requestOrigin(request);
    const [frontBuf, backBuf] = await Promise.all([
      front.arrayBuffer().then((ab) => Buffer.from(ab)),
      back.arrayBuffer().then((ab) => Buffer.from(ab)),
    ]);

    const [savedFront, savedBack] = await Promise.all([
      savePrivateRentalDoc(frontBuf, "front", origin, ttlSeconds),
      savePrivateRentalDoc(backBuf, "back", origin, ttlSeconds),
    ]);

    // Persist customer verification record for Admin -> Customer Details
    const customerName = readStr(form, "customerName", 120) || "Customer";
    const rawService = readStr(form, "service", 80).toLowerCase();
    const service = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(rawService)
      ? rawService
      : "rent-a-car";
    const recordId = generateId("cust");

    await createCustomerRecord({
      id: recordId,
      reference: readStr(form, "reference", 60),
      service,
      vehicleId: readStr(form, "vehicleId", 80),
      vehicleName: readStr(form, "vehicleName", 120),
      customerName,
      nicNumber: readStr(form, "nicNumber", 60),
      phone: readStr(form, "phone", 50),
      address: readStr(form, "address", 300),
      email: readStr(form, "email", 160),
      pickupDate: readStr(form, "pickupDate", 40),
      returnDate: readStr(form, "returnDate", 40),
      pickupTime: readStr(form, "pickupTime", 20),
      pickupLocation: readStr(form, "pickupLocation", 200),
      specialNotes: readStr(form, "specialNotes", 1500),
      estimatedTotal: readStr(form, "estimatedTotal", 60),
      nicFrontPath: savedFront.objectPath,
      nicBackPath: savedBack.objectPath,
      nicExpiresAt: expiresAt,
      createdAt: now.toISOString(),
    });

    return NextResponse.json(
      {
        recordId,
        nicFrontUrl: savedFront.signedUrl,
        nicBackUrl: savedBack.signedUrl,
        expiresInHours: settings.nicExpiryHours,
        expiresAt,
      },
      { status: 201, headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  } catch (err) {
    const message =
      err instanceof Error &&
      /PNG or JPEG|5 MB|empty|not configured/i.test(err.message)
        ? err.message
        : "Could not upload NIC photos. Please try again.";
    return NextResponse.json(
      { error: message },
      { status: 400, headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  }
}
