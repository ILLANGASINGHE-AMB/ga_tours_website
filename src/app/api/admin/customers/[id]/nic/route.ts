import { NextResponse } from "next/server";
import { ADMIN_RESPONSE_HEADERS, getAdminSession } from "@/lib/auth";
import { getCustomerRecordById } from "@/lib/customerRecords";
import { readPrivateRentalDoc } from "@/lib/rentalDocs";
import { checkRateLimit, clientIp, rateLimitHeaders } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

function safeFilenamePart(raw: string, fallback: string): string {
  const cleaned = raw
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned || fallback;
}

/**
 * Authenticated Admin-only NIC photo preview & download endpoint.
 * Always allows Admin to view and download stored NIC images even after
 * the customer's shared WhatsApp link has expired.
 */
export async function GET(
  request: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const limit = checkRateLimit("admin_customer_nic_get", `${clientIp(request)}|${session.userId}`, {
    limit: 120,
    windowMs: 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests." },
      { status: 429, headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  }

  const { id } = await ctx.params;
  const { searchParams } = new URL(request.url);
  const side = searchParams.get("side") === "back" ? "back" : "front";
  const isDownload = searchParams.get("download") === "1";

  const record = await getCustomerRecordById(id);
  if (!record) {
    return NextResponse.json(
      { error: "Customer record not found." },
      { status: 404, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const objectPath = side === "back" ? record.nicBackPath : record.nicFrontPath;
  const file = await readPrivateRentalDoc(objectPath);
  if (!file) {
    return NextResponse.json(
      { error: "NIC photo is no longer available in storage." },
      { status: 404, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const namePart = safeFilenamePart(record.customerName, "Customer");
  const refPart = safeFilenamePart(record.reference || record.id, "NIC");
  const sideLabel = side === "back" ? "NIC-Back" : "NIC-Front";
  const downloadFilename = `${namePart}-${refPart}-${sideLabel}.${file.ext}`;

  const headers: Record<string, string> = {
    ...ADMIN_RESPONSE_HEADERS,
    ...rateLimitHeaders(limit),
    "Content-Type": file.contentType,
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
  };

  if (isDownload) {
    headers["Content-Disposition"] = `attachment; filename="${downloadFilename}"`;
  } else {
    headers["Content-Disposition"] = `inline; filename="${downloadFilename}"`;
  }

  return new NextResponse(new Uint8Array(file.data), { headers });
}
