import { NextResponse } from "next/server";
import { readDb, writeDb, addActivity, generateBookingReference, PRIVATE_DOCS_DIR } from "@/lib/store";
import { generateId } from "@/lib/utils";
import type { Booking, BookingDocument, ServiceSlug } from "@/types/cms";
import fs from "fs";
import path from "path";

const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "application/pdf",
]);
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

function safeExt(filename: string, mime: string): string {
  const ext = path.extname(filename).toLowerCase();
  if ([".jpg", ".jpeg", ".png", ".pdf"].includes(ext)) return ext;
  if (mime === "image/png") return ".png";
  if (mime === "application/pdf") return ".pdf";
  return ".jpg";
}

async function savePrivateFile(
  file: File,
  label: BookingDocument["label"],
  bookingRef: string
): Promise<BookingDocument> {
  if (!ALLOWED_MIME.has(file.type)) {
    throw new Error(`${label}: Only JPG, JPEG, PNG, or PDF files are allowed.`);
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error(`${label}: File size must be under 5 MB.`);
  }
  if (!fs.existsSync(PRIVATE_DOCS_DIR)) {
    fs.mkdirSync(PRIVATE_DOCS_DIR, { recursive: true });
  }
  const id = generateId("doc");
  const ext = safeExt(file.name, file.type);
  const storedName = `${bookingRef}-${id}${ext}`;
  const fullPath = path.join(PRIVATE_DOCS_DIR, storedName);
  const buffer = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(fullPath, buffer);

  return {
    id,
    label,
    originalName: file.name,
    storedName,
    mimeType: file.type,
    sizeBytes: file.size,
    uploadedAt: new Date().toISOString(),
  };
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") || "";
    const db = readDb();

    let fields: Record<string, string> = {};
    const uploadedDocs: { file: File; label: BookingDocument["label"] }[] = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      for (const [key, value] of formData.entries()) {
        if (typeof value === "string") {
          fields[key] = value.trim();
        } else if (value instanceof File && value.size > 0) {
          if (key === "nicFront") uploadedDocs.push({ file: value, label: "NIC Front" });
          if (key === "nicBack") uploadedDocs.push({ file: value, label: "NIC Back" });
          if (key === "otherDoc") uploadedDocs.push({ file: value, label: "Passport / Other" });
        }
      }
    } else {
      const json = (await request.json()) as Record<string, unknown>;
      for (const [k, v] of Object.entries(json)) {
        if (v !== undefined && v !== null) fields[k] = String(v).trim();
      }
    }

    const service = fields.service as ServiceSlug;
    if (!["rent-a-car", "tourism", "wedding-and-events"].includes(service)) {
      return NextResponse.json({ error: "Invalid service selected." }, { status: 400 });
    }
    if (!fields.customerName || !fields.customerPhone) {
      return NextResponse.json(
        { error: "Customer name and contact number are required." },
        { status: 400 }
      );
    }

    const reference = generateBookingReference(db, service);
    const savedDocs: BookingDocument[] = [];
    for (const item of uploadedDocs) {
      const saved = await savePrivateFile(item.file, item.label, reference);
      savedDocs.push(saved);
    }

    const vehicle = db.vehicles.find((v) => v.id === fields.vehicleId);
    const now = new Date().toISOString();

    const booking: Booking = {
      id: generateId("bk"),
      reference,
      service,
      vehicleId: vehicle?.id || fields.vehicleId || undefined,
      vehicleName: vehicle?.name || fields.vehicleName || "Vehicle to be assigned",
      status: "New",
      customerName: fields.customerName,
      customerPhone: fields.customerPhone,
      customerEmail: fields.customerEmail || "",
      customerAddress: fields.customerAddress || undefined,
      nicOrPassport: fields.nicOrPassport || undefined,
      pickupDate: fields.pickupDate || undefined,
      pickupTime: fields.pickupTime || undefined,
      returnDate: fields.returnDate || undefined,
      returnTime: fields.returnTime || undefined,
      pickupLocation: fields.pickupLocation || undefined,
      returnLocation: fields.returnLocation || undefined,
      passengerCount: fields.passengerCount || undefined,
      destination: fields.destination || undefined,
      tripType: fields.tripType || undefined,
      eventType: fields.eventType || undefined,
      eventLocation: fields.eventLocation || undefined,
      duration: fields.duration || undefined,
      notes: fields.notes || undefined,
      documentConsent: fields.documentConsent === "true",
      documents: savedDocs,
      internalNotes: [],
      createdAt: now,
      updatedAt: now,
    };

    db.bookings.unshift(booking);
    addActivity(
      db,
      "Customer Inquiry",
      "New Booking Request",
      reference,
      `${booking.customerName} requested ${booking.vehicleName} (${service})${
        savedDocs.length ? ` with ${savedDocs.length} private document(s)` : ""
      }.`
    );
    writeDb(db);

    const whatsappNumber =
      service === "rent-a-car"
        ? db.settings.whatsappRentACar
        : service === "tourism"
          ? db.settings.whatsappTourism
          : db.settings.whatsappEvents;

    return NextResponse.json(
      {
        booking,
        whatsappNumber: whatsappNumber || db.settings.whatsappDefault,
        pdfUrl: `/api/bookings/${booking.id}/pdf`,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save booking request.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
