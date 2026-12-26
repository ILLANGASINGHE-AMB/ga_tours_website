import { NextResponse } from "next/server";
import { getCustomerRecordById } from "@/lib/customerRecords";
import { readPrivateRentalDoc, verifyShortNicLink } from "@/lib/rentalDocs";
import { checkRateLimit, clientIp, rateLimitHeaders } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

function htmlNotice(title: string, message: string, status: number) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${title} — GA Tours</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#faf8f4;color:#1e1c1a;font-family:system-ui,-apple-system,sans-serif;padding:24px}.card{max-width:420px;background:#fff;border:1px solid rgba(30,28,26,.1);border-radius:20px;padding:28px;text-align:center;box-shadow:0 10px 30px rgba(30,28,26,.06)}h1{margin:0 0 10px;font-size:20px}p{margin:0;font-size:14px;line-height:1.6;color:#5b554e}</style></head><body><div class="card"><h1>${title}</h1><p>${message}</p></div></body></html>`;
  return new NextResponse(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet",
    },
  });
}

/**
 * Short, branded NIC photo viewer for WhatsApp links:
 *   https://<domain>/nic/<recordId>/front?k=<16-char-hmac>
 *   https://<domain>/nic/<recordId>/back?k=<16-char-hmac>
 *
 * Enforces live expiration from `customer_records.nic_expires_at`, so adjusting
 * or deleting a record in Admin -> Customer Details takes effect immediately.
 */
export async function GET(
  request: Request,
  ctx: { params: Promise<{ id: string; side: string }> }
) {
  const ip = clientIp(request);
  const limit = checkRateLimit("nic_short_link", ip, {
    limit: 60,
    windowMs: 60 * 1000,
  });
  if (!limit.allowed) {
    return htmlNotice("Too Many Requests", "Please wait a moment and try again.", 429);
  }

  const { id, side: rawSide } = await ctx.params;
  const side: "front" | "back" | null =
    rawSide === "front" || rawSide === "f"
      ? "front"
      : rawSide === "back" || rawSide === "b"
        ? "back"
        : null;

  const { searchParams } = new URL(request.url);
  const token = searchParams.get("k");
  const isDownload = searchParams.get("dl") === "1";

  if (!side || !verifyShortNicLink(id, side, token)) {
    return htmlNotice(
      "Invalid Link",
      "This NIC verification link is invalid. Please request a fresh reservation message.",
      403
    );
  }

  const record = await getCustomerRecordById(id);
  if (!record) {
    return htmlNotice(
      "Photo Unavailable",
      "This NIC verification record has been removed or no longer exists.",
      404
    );
  }

  const expiresMs = new Date(record.nicExpiresAt).getTime();
  if (Number.isFinite(expiresMs) && expiresMs <= Date.now()) {
    return htmlNotice(
      "Link Expired",
      "This NIC verification link has expired. GA Tours staff can still view and download it anytime in the Admin Panel under Customer Details.",
      410
    );
  }

  const objectPath = side === "back" ? record.nicBackPath : record.nicFrontPath;
  const file = await readPrivateRentalDoc(objectPath);
  if (!file) {
    return htmlNotice(
      "Photo Unavailable",
      "This NIC photo is no longer available in storage.",
      404
    );
  }

  // The reference comes from the public booking form: keep only safe characters for the header.
  const safeRef = (record.reference || record.id).replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 48) || "NIC";
  const filename = `NIC-${side === "front" ? "Front" : "Back"}-${safeRef}.${file.ext}`;

  return new NextResponse(new Uint8Array(file.data), {
    headers: {
      ...rateLimitHeaders(limit),
      "Content-Type": file.contentType,
      "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename="${filename}"`,
      "Cache-Control": "private, no-store, max-age=0",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
