import { NextResponse } from "next/server";
import { readDb, writeDb, addActivity } from "@/lib/store";
import { generateId } from "@/lib/utils";
import type { ServiceSlug } from "@/types/cms";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      customerName?: string;
      location?: string;
      service?: ServiceSlug;
      rating?: number;
      message?: string;
      consentGiven?: boolean;
    };

    if (!body.customerName?.trim() || !body.message?.trim()) {
      return NextResponse.json(
        { error: "Please provide your name and feedback message." },
        { status: 400 }
      );
    }
    if (!body.consentGiven) {
      return NextResponse.json(
        { error: "Please confirm consent before submitting your review." },
        { status: 400 }
      );
    }

    const db = readDb();
    const item = {
      id: generateId("test"),
      customerName: body.customerName.trim(),
      location: (body.location || "Sri Lanka").trim(),
      service: (body.service || "rent-a-car") as ServiceSlug,
      rating: Math.min(5, Math.max(1, Number(body.rating || 5))),
      message: body.message.trim(),
      status: "Pending" as const,
      published: false,
      consentGiven: true,
      createdAt: new Date().toISOString(),
    };

    db.testimonials.unshift(item);
    addActivity(
      db,
      "Public Visitor",
      "Feedback Submitted",
      item.customerName,
      `Submitted a ${item.rating}-star review (pending admin moderation).`
    );
    writeDb(db);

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
