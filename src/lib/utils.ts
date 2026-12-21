import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Booking, ServiceSlug } from "@/types/cms";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatServiceName(slug: ServiceSlug): string {
  switch (slug) {
    case "rent-a-car":
      return "Rent a Car";
    case "tourism":
      return "Tourism";
    case "wedding-and-events":
      return "Wedding & Events";
    default:
      return slug;
  }
}

export function cleanWhatsAppNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0") && digits.length === 10) {
    return `94${digits.slice(1)}`;
  }
  return digits;
}

export function buildBookingWhatsAppMessage(booking: Booking): string {
  const lines: string[] = [];

  if (booking.service === "rent-a-car") {
    lines.push("NEW VEHICLE RENTAL REQUEST");
  } else if (booking.service === "tourism") {
    lines.push("NEW TOURISM TRANSPORT INQUIRY");
  } else {
    lines.push("NEW WEDDING / EVENT HIRE QUOTATION");
  }

  lines.push(`Booking Reference: ${booking.reference}`);
  lines.push("");
  lines.push("CUSTOMER");
  lines.push(`Name: ${booking.customerName}`);
  lines.push(`Contact: ${booking.customerPhone}`);
  if (booking.customerEmail) lines.push(`Email: ${booking.customerEmail}`);
  if (booking.customerAddress) lines.push(`Address: ${booking.customerAddress}`);
  if (booking.nicOrPassport) lines.push(`NIC/Passport: ${booking.nicOrPassport}`);
  lines.push("");
  lines.push("VEHICLE");
  lines.push(booking.vehicleName);
  lines.push("");

  if (booking.service === "rent-a-car") {
    lines.push("RENTAL DETAILS");
    if (booking.pickupDate) {
      lines.push(`Pickup: ${booking.pickupDate}${booking.pickupTime ? ` ${booking.pickupTime}` : ""}`);
    }
    if (booking.returnDate) {
      lines.push(`Return: ${booking.returnDate}${booking.returnTime ? ` ${booking.returnTime}` : ""}`);
    }
    if (booking.pickupLocation) lines.push(`Pickup location: ${booking.pickupLocation}`);
    if (booking.returnLocation) lines.push(`Return location: ${booking.returnLocation}`);
    if (booking.documents?.length > 0) {
      lines.push("");
      lines.push("DOCUMENTS");
      for (const doc of booking.documents) {
        lines.push(`${doc.label}: uploaded securely`);
      }
      lines.push("(Note: Uploaded ID copies are stored privately in our system.)");
    }
  } else if (booking.service === "tourism") {
    lines.push("TRIP DETAILS");
    if (booking.tripType) lines.push(`Trip type: ${booking.tripType}`);
    if (booking.passengerCount) lines.push(`Passengers: ${booking.passengerCount}`);
    if (booking.pickupLocation) lines.push(`Pickup: ${booking.pickupLocation}`);
    if (booking.destination) lines.push(`Destination: ${booking.destination}`);
    if (booking.pickupDate) {
      lines.push(`Travel date: ${booking.pickupDate}${booking.pickupTime ? ` ${booking.pickupTime}` : ""}`);
    }
    if (booking.returnDate) lines.push(`Return date: ${booking.returnDate}`);
  } else {
    lines.push("EVENT DETAILS");
    if (booking.eventType) lines.push(`Event type: ${booking.eventType}`);
    if (booking.pickupDate) lines.push(`Event date: ${booking.pickupDate}`);
    if (booking.eventLocation) lines.push(`Event location: ${booking.eventLocation}`);
    if (booking.pickupLocation) lines.push(`Pickup location: ${booking.pickupLocation}`);
    if (booking.duration) lines.push(`Required duration: ${booking.duration}`);
  }

  if (booking.notes) {
    lines.push("");
    lines.push("REQUIREMENTS");
    lines.push(booking.notes);
  }

  lines.push("");
  lines.push("Please review this booking request.");
  return lines.join("\n");
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const num = cleanWhatsAppNumber(phone);
  return `https://wa.me/${num}?text=${encodeURIComponent(message)}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDateShort(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
