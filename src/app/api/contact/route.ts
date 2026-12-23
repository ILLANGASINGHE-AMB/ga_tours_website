import { NextResponse } from "next/server";
import { readDb, writeDb, addActivity } from "@/lib/store";
import { generateId } from "@/lib/utils";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      phone?: string;
      subject?: string;
      message?: string;
      contactMethod?: string;
    };

    const name = (body.name || "").trim();
    const phone = (body.phone || "").trim();
    const email = (body.email || "").trim();
    const message = (body.message || "").trim();
    const contactMethod = (body.contactMethod || "").trim();

    if (!name) {
      return NextResponse.json(
        { error: "Please enter your name." },
        { status: 400 }
      );
    }

    if (!phone && !email) {
      return NextResponse.json(
        { error: "Please provide a phone number or email address so we can reach you." },
        { status: 400 }
      );
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (!message) {
      return NextResponse.json(
        { error: "Please include your inquiry details or message." },
        { status: 400 }
      );
    }

    const db = readDb();
    const msg = {
      id: generateId("msg"),
      name,
      email,
      phone,
      subject: (body.subject || "General Inquiry").trim(),
      message,
      status: "Unread" as const,
      createdAt: new Date().toISOString(),
    };

    db.contactMessages.unshift(msg);
    addActivity(
      db,
      "Public Visitor",
      "Contact Inquiry",
      msg.name,
      `Sent message: "${msg.subject}"${contactMethod ? ` via ${contactMethod}` : ""}.`
    );
    writeDb(db);

    return NextResponse.json(
      { message: "Your message has been sent. Our team will respond shortly." },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
