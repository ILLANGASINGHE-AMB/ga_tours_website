import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { readDb, writeDb, addActivity } from "@/lib/store";
import { sqlInsertFeedback } from "@/lib/sqlCatalog";
import { generateId } from "@/lib/utils";
import { clientIp, recordFailure, retryAfter } from "@/lib/rateLimit";
import type { ServiceSlug } from "@/types/cms";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      customerName?: string;
      email?: string;
      location?: string;
      service?: ServiceSlug;
      rating?: number;
      message?: string;
      consentGiven?: boolean;
    };

    // At most 5 reviews per visitor every 15 minutes, to keep spam out of the moderation queue.
    const ip = clientIp(request);
    if ((await retryAfter("feedback", ip)) > 0) {
      return NextResponse.json({ error: "Please wait a little before sending another review." }, { status: 429 });
    }
    await recordFailure("feedback", ip, 5);

    if (!body.customerName?.trim() || !body.message?.trim()) {
      return NextResponse.json(
        { error: "Please provide your name and feedback message." },
        { status: 400 }
      );
    }
    const email = (body.email || "").trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please provide a valid email address." },
        { status: 400 }
      );
    }
    if (!body.consentGiven) {
      return NextResponse.json(
        { error: "Please confirm consent before submitting your review." },
        { status: 400 }
      );
    }

    if (body.customerName.length > 80 || email.length > 160 || (body.location || "").length > 80 || body.message.length > 1500) {
      return NextResponse.json({ error: "Your name, email, location or message is too long." }, { status: 400 });
    }
    const serviceOk = ["rent-a-car", "tourism", "wedding-and-events"].includes(body.service || "rent-a-car");
    if (!serviceOk) {
      return NextResponse.json({ error: "Unknown service." }, { status: 400 });
    }

    const db = await readDb();
    const item = {
      id: generateId("test"),
      customerName: body.customerName.trim(),
      email,
      location: (body.location || "Sri Lanka").trim(),
      service: (body.service || "rent-a-car") as ServiceSlug,
      rating: Math.min(5, Math.max(1, Number(body.rating || 5))),
      message: body.message.trim(),
      status: "Pending" as const,
      published: false,
      consentGiven: true,
      createdAt: new Date().toISOString(),
    };

    await sqlInsertFeedback(item);
    db.testimonials.unshift(item);
    addActivity(
      db,
      "Public Visitor",
      "Feedback Submitted",
      item.customerName,
      `Submitted a ${item.rating}-star review (pending admin moderation).`
    );
    await writeDb(db);
    revalidatePath("/feedback");
    revalidatePath("/");

    return NextResponse.json(
      {
        message:
          "Thank you for your feedback! It has been received and will appear publicly after admin moderation.",
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
