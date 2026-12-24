import { NextResponse } from "next/server";
import { ADMIN_RESPONSE_HEADERS, getAdminSession } from "@/lib/auth";
import {
  deleteCustomerRecord,
  getRentalDocSettings,
  listCustomerRecords,
  purgeExpiredCustomerRecords,
  recalculateAllCustomerExpiries,
  saveRentalDocSettings,
  updateCustomerRecordExpiry,
} from "@/lib/customerRecords";
import { clampExpiryHours } from "@/lib/rentalDocs";
import { checkRateLimit, clientIp, rateLimitHeaders } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const limit = checkRateLimit("admin_customers_get", `${clientIp(request)}|${session.userId}`, {
    limit: 60,
    windowMs: 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests." },
      { status: 429, headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  }

  const settings = await getRentalDocSettings();
  if (settings.autoDeleteExpired) {
    await purgeExpiredCustomerRecords("System (Auto-Expiry)");
  }
  const records = await listCustomerRecords();

  return NextResponse.json(
    { records, settings },
    { headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
  );
}

export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const limit = checkRateLimit("admin_customers_patch", `${clientIp(request)}|${session.userId}`, {
    limit: 40,
    windowMs: 5 * 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many updates. Please wait a moment." },
      { status: 429, headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  }

  try {
    const body = (await request.json()) as {
      action?: "settings" | "updateExpiry";
      nicExpiryHours?: number;
      autoDeleteExpired?: boolean;
      applyToExisting?: boolean;
      id?: string;
      expiresAt?: string;
      extendHours?: number;
    };

    if (body.action === "settings") {
      const hours = clampExpiryHours(body.nicExpiryHours);
      const saved = await saveRentalDocSettings(
        {
          nicExpiryHours: hours,
          autoDeleteExpired: Boolean(body.autoDeleteExpired),
        },
        session.name
      );

      let updatedExisting = 0;
      if (body.applyToExisting) {
        updatedExisting = await recalculateAllCustomerExpiries(saved.nicExpiryHours);
      }

      let purged = { removedRecords: 0, removedFiles: 0 };
      if (saved.autoDeleteExpired) {
        purged = await purgeExpiredCustomerRecords(session.name);
      }

      const records = await listCustomerRecords();
      return NextResponse.json(
        { records, settings: saved, updatedExisting, purged },
        { headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
      );
    }

    if (body.action === "updateExpiry" && body.id) {
      let nextIso: string | null = null;
      if (typeof body.extendHours === "number" && Number.isFinite(body.extendHours)) {
        const hrs = clampExpiryHours(body.extendHours);
        nextIso = new Date(Date.now() + hrs * 3600 * 1000).toISOString();
      } else if (typeof body.expiresAt === "string" && body.expiresAt.trim()) {
        const parsed = new Date(body.expiresAt);
        if (!Number.isNaN(parsed.getTime())) {
          nextIso = parsed.toISOString();
        }
      }

      if (!nextIso) {
        return NextResponse.json(
          { error: "Invalid expiration date or duration." },
          { status: 400, headers: ADMIN_RESPONSE_HEADERS }
        );
      }

      const updated = await updateCustomerRecordExpiry(body.id, nextIso);
      if (!updated) {
        return NextResponse.json(
          { error: "Customer record not found." },
          { status: 404, headers: ADMIN_RESPONSE_HEADERS }
        );
      }

      const [records, settings] = await Promise.all([
        listCustomerRecords(),
        getRentalDocSettings(),
      ]);
      return NextResponse.json(
        { records, settings },
        { headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
      );
    }

    return NextResponse.json(
      { error: "Unknown action." },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not update customer settings.";
    return NextResponse.json(
      { error: message },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
}

export async function DELETE(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const limit = checkRateLimit("admin_customers_delete", `${clientIp(request)}|${session.userId}`, {
    limit: 30,
    windowMs: 5 * 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many delete requests." },
      { status: 429, headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      id?: string;
      purgeExpired?: boolean;
    };

    if (body.purgeExpired) {
      const purged = await purgeExpiredCustomerRecords(session.name);
      const [records, settings] = await Promise.all([
        listCustomerRecords(),
        getRentalDocSettings(),
      ]);
      return NextResponse.json(
        { records, settings, purged },
        { headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
      );
    }

    if (body.id) {
      const ok = await deleteCustomerRecord(body.id, session.name);
      if (!ok) {
        return NextResponse.json(
          { error: "Customer record not found." },
          { status: 404, headers: ADMIN_RESPONSE_HEADERS }
        );
      }
      const [records, settings] = await Promise.all([
        listCustomerRecords(),
        getRentalDocSettings(),
      ]);
      return NextResponse.json(
        { records, settings },
        { headers: { ...ADMIN_RESPONSE_HEADERS, ...rateLimitHeaders(limit) } }
      );
    }

    return NextResponse.json(
      { error: "Specify a customer record id or purgeExpired." },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not delete customer record.";
    return NextResponse.json(
      { error: message },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
}
