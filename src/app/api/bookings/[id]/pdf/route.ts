import { NextResponse } from "next/server";
import { readDb } from "@/lib/store";
import { generateBookingPdfBytes } from "@/lib/pdf";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = readDb();
  const booking = db.bookings.find((b) => b.id === id || b.reference === id);
  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const bytes = await generateBookingPdfBytes(booking, db.settings);
  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="GA-Tours-${booking.reference}.pdf"`,
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
