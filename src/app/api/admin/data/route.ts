import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { readDb, writeDb, addActivity } from "@/lib/store";
import type { Database } from "@/types/cms";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = readDb();
  const { users: _users, ...safeDb } = db;
  void _users;
  return NextResponse.json({
    session,
    data: safeDb,
  });
}

export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      section: keyof Omit<Database, "users" | "activityLogs">;
      value: unknown;
      summary?: string;
    };

    const allowed: (keyof Omit<Database, "users" | "activityLogs">)[] = [
      "settings",
      "hero",
      "homepageSections",
      "services",
      "whyChooseUs",
      "navigation",
      "vehicles",
      "faqs",
      "testimonials",
      "gallery",
      "seo",
      "bookings",
      "contactMessages",
    ];

    if (!allowed.includes(body.section)) {
      return NextResponse.json({ error: "Invalid section key." }, { status: 400 });
    }

    const db = readDb();
    (db as unknown as Record<string, unknown>)[body.section] = body.value;
    addActivity(
      db,
      session.name,
      "CMS Updated",
      body.section,
      body.summary || `Updated ${body.section} content in Admin Panel.`
    );
    writeDb(db);

    const { users: _users, ...safeDb } = db;
    void _users;
    return NextResponse.json({ ok: true, data: safeDb });
  } catch {
    return NextResponse.json({ error: "Failed to save changes." }, { status: 400 });
  }
}
