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
    };

    if (!body.name?.trim() || !body.phone?.trim() || !body.message?.trim()) {
      return NextResponse.json(
        { error: "Name, phone number, and message are required." },
        { status: 400 }
      );
    }

    const db = readDb();
    const msg = {
      id: generateId("msg"),
      name: body.name.trim(),
      email: (body.email || "").trim(),
      phone: body.phone.trim(),
      subject: (body.subject || "General Inquiry").trim(),
      message: body.message.trim(),
      status: "Unread" as const,
      createdAt: new Date().toISOString(),
    };

    db.contactMessages.unshift(msg);
    addActivity(
      db,
      "Public Visitor",
      "Contact Inquiry",
      msg.name,
      `Sent message: "${msg.subject}".`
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
