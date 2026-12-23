import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/auth";
import { readDb, writeDb, addActivity } from "@/lib/store";
import { cleanupRemovedUploads, collectMediaNames } from "@/lib/media";
import type { Database } from "@/types/cms";
import { z } from "zod";
import { assetPath } from "@/lib/siteConfig";

const str = (max: number) => z.string().trim().max(max);
const vehiclesSchema = z.array(
  z.object({
    id: str(80).min(1),
    slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80),
    name: str(80).min(1),
    shortName: str(60),
    service: z.enum(["rent-a-car", "tourism", "wedding-and-events"]),
    categoryLabel: str(60),
    tagline: str(300),
    description: str(3000),
    startingPrice: str(60).optional(),
    priceUnit: str(80).optional(),
    availabilityNote: str(200),
    featured: z.boolean(),
    active: z.boolean(),
    archived: z.boolean(),
    image: assetPath,
    cutoutImage: z.union([z.literal(""), assetPath]).optional(),
    galleryImages: z.array(assetPath).max(20),
    features: z.array(str(120)).max(30),
    specs: z.object({
      capacity: str(60),
      transmission: z.enum(["Automatic", "Manual", "CVT Hybrid"]),
      fuelType: z.enum(["Petrol", "Diesel", "Hybrid"]),
      luggage: str(60),
      ac: str(60),
      driverOption: str(60),
      year: str(10),
      color: str(40),
    }),
    order: z.number(),
  })
).refine((v) => new Set(v.map((x) => x.slug)).size === v.length && new Set(v.map((x) => x.id)).size === v.length, "Duplicate vehicle slug or id.");

const gallerySchema = z.array(
  z.object({
    id: str(80).min(1),
    title: str(120).min(1),
    caption: str(400),
    category: z.enum(["Vehicles", "Tourism", "Weddings", "Events", "Company"]),
    image: assetPath,
    alt: str(200),
    featured: z.boolean(),
    visible: z.boolean(),
    order: z.number(),
  })
).refine((items) => new Set(items.map((x) => x.id)).size === items.length, "Duplicate gallery item id.");

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = await readDb();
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
      "whyChooseUs",
      "navigation",
      "vehicles",
      "faqs",
      "testimonials",
      "gallery",
      "seo",
    ];

    if (!allowed.includes(body.section)) {
      return NextResponse.json({ error: "Invalid section key." }, { status: 400 });
    }

    let value = body.value;
    if (body.section === "vehicles") {
      const parsed = vehiclesSchema.safeParse(value);
      if (!parsed.success) {
        const i = parsed.error.issues[0];
        return NextResponse.json({ error: `vehicles.${i.path.join(".")}: ${i.message}` }, { status: 400 });
      }
      value = parsed.data;
    } else if (body.section === "gallery") {
      const parsed = gallerySchema.safeParse(value);
      if (!parsed.success) {
        const i = parsed.error.issues[0];
        return NextResponse.json({ error: `gallery.${i.path.join(".")}: ${i.message}` }, { status: 400 });
      }
      value = parsed.data;
    }

    const db = await readDb();
    const beforeMedia = collectMediaNames(db);
    (db as unknown as Record<string, unknown>)[body.section] = value;
    addActivity(
      db,
      session.name,
      "CMS Updated",
      body.section,
      body.summary || `Updated ${body.section} content in Admin Panel.`
    );
    await writeDb(db);
    await cleanupRemovedUploads(beforeMedia, db);

    if (body.section === "vehicles") {
      revalidatePath("/");
      revalidatePath("/our-fleet");
      revalidatePath("/rent-a-car");
      revalidatePath("/tourism");
      revalidatePath("/wedding-and-events");
    } else if (body.section === "gallery") {
      revalidatePath("/");
      revalidatePath("/gallery");
    }

    const { users: _users, ...safeDb } = db;
    void _users;
    return NextResponse.json({ ok: true, data: safeDb });
  } catch {
    return NextResponse.json({ error: "Failed to save changes." }, { status: 400 });
  }
}
