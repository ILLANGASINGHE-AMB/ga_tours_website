import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { addActivity, bumpRevision, updateDb } from "@/lib/store";
import { sqlInsertFeedback } from "@/lib/sqlCatalog";
import { generateId } from "@/lib/utils";
import {
  checkRateLimit,
  clientIp,
  logSecurityEvent,
  rateLimitHeaders,
  recordFailure,
  retryAfter,
} from "@/lib/rateLimit";
import type { ServiceSlug } from "@/types/cms";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const ip = clientIp(request);

    // Burst rate limit (max 5 requests per 15 minutes per IP)
    const burst = checkRateLimit("feedback_burst", ip, {
      limit: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!burst.allowed) {
      return NextResponse.json(
        { error: "Please wait a little before sending another review." },
        { status: 429, headers: rateLimitHeaders(burst) }
      );
    }

    // Persistent cross-instance lockout check
    const wait = await retryAfter("feedback", ip);
    if (wait > 0) {
      return NextResponse.json(
        { error: "Please wait a little before sending another review." },
        { status: 429, headers: { "Retry-After": String(wait) } }
      );
    }

    const contentType = request.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return NextResponse.json({ error: "Invalid request content type." }, { status: 415 });
    }

    const body = (await request.json()) as {
      customerName?: string;
      email?: string;
      location?: string;
      service?: ServiceSlug;
      rating?: number;
      message?: string;
      consentGiven?: boolean;
      website?: string;
    };

    // Invisible honeypot field: automated bots that fill it are silently dropped without DB writes
    if (typeof body.website === "string" && body.website.trim().length > 0) {
      await logSecurityEvent("feedback_honeypot_triggered", "bot", ip, "Blocked automated feedback spam.");
      return NextResponse.json(
        {
          message:
            "Thank you for your feedback! It has been received and will appear publicly after admin moderation.",
        },
        { status: 201 }
      );
    }

    await recordFailure("feedback", ip, 5);

    if (!body.customerName?.trim() || !body.message?.trim()) {
      return NextResponse.json(
        { error: "Please provide your name and feedback message." },
        { status: 400, headers: rateLimitHeaders(burst) }
      );
    }
    const email = (body.email || "").trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please provide a valid email address." },
        { status: 400, headers: rateLimitHeaders(burst) }
      );
    }
    if (!body.consentGiven) {
      return NextResponse.json(
        { error: "Please confirm consent before submitting your review." },
        { status: 400, headers: rateLimitHeaders(burst) }
      );
    }

    if (
      body.customerName.length > 80 ||
      email.length > 160 ||
      (body.location || "").length > 80 ||
      body.message.length > 1500
    ) {
      return NextResponse.json(
        { error: "Your name, email, location or message is too long." },
        { status: 400, headers: rateLimitHeaders(burst) }
      );
    }
    const serviceOk = ["rent-a-car", "tourism", "wedding-and-events"].includes(
      body.service || "rent-a-car"
    );
    if (!serviceOk) {
      return NextResponse.json({ error: "Unknown service." }, { status: 400 });
    }

    const item = {
      id: generateId("test"),
      customerName: body.customerName.trim(),
      email,
      location: (body.location || "Sri Lanka").trim(),
      service: (body.service || "rent-a-car") as ServiceSlug,
      rating: Math.min(5, Math.max(1, Math.round(Number(body.rating || 5)))),
      message: body.message.trim(),
      status: "Pending" as const,
      published: false,
      consentGiven: true,
      createdAt: new Date().toISOString(),
    };

    await sqlInsertFeedback(item);
    // Atomic save: a review arriving while an admin saves must not overwrite the admin's changes.
    await updateDb((db) => {
      db.testimonials.unshift(item);
      bumpRevision(db, "testimonials"); // an admin editing reviews must reload before saving
      addActivity(
        db,
        "Public Visitor",
        "Feedback Submitted",
        item.customerName,
        `Submitted a ${item.rating}-star review (pending admin moderation).`
      );
    });
    revalidatePath("/feedback");
    revalidatePath("/");

    return NextResponse.json(
      {
        message:
          "Thank you for your feedback! It has been received and will appear publicly after admin moderation.",
      },
      { status: 201, headers: rateLimitHeaders(burst) }
    );
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
