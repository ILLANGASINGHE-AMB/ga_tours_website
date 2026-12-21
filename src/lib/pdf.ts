import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { Booking, SiteSettings } from "@/types/cms";
import { formatServiceName } from "@/lib/utils";

export async function generateBookingPdfBytes(
  booking: Booking,
  settings: SiteSettings
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const charcoal = rgb(0.08, 0.09, 0.12);
  const slate = rgb(0.35, 0.39, 0.45);
  const gold = rgb(0.74, 0.56, 0.25);
  const lightBg = rgb(0.96, 0.96, 0.95);
  const border = rgb(0.87, 0.87, 0.85);
  const white = rgb(1, 1, 1);

  // Header Banner
  page.drawRectangle({
    x: 0,
    y: height - 120,
    width,
    height: 120,
    color: charcoal,
  });

  page.drawText(settings.companyName.toUpperCase(), {
    x: 48,
    y: height - 56,
    size: 24,
    font: fontBold,
    color: white,
  });

  page.drawText(settings.tagline, {
    x: 48,
    y: height - 78,
    size: 10,
    font: fontRegular,
    color: rgb(0.8, 0.82, 0.86),
  });

  page.drawText("BOOKING SUMMARY", {
    x: width - 190,
    y: height - 50,
    size: 11,
    font: fontBold,
    color: gold,
  });

  page.drawText(booking.reference, {
    x: width - 190,
    y: height - 72,
    size: 16,
    font: fontBold,
    color: white,
  });

  page.drawText(`Status: ${booking.status}`, {
    x: width - 190,
    y: height - 92,
    size: 9.5,
    font: fontRegular,
    color: rgb(0.82, 0.84, 0.88),
  });

  let y = height - 156;

  const drawSectionHeading = (title: string) => {
    page.drawRectangle({
      x: 48,
      y: y - 4,
      width: width - 96,
      height: 24,
      color: lightBg,
    });
    page.drawLine({
      start: { x: 48, y: y - 4 },
      end: { x: 48, y: y + 20 },
      thickness: 3,
      color: gold,
    });
    page.drawText(title, {
      x: 60,
      y: y + 4,
      size: 10,
      font: fontBold,
      color: charcoal,
    });
    y -= 28;
  };

  const drawRow = (label: string, value: string | undefined) => {
    if (!value) return;
    page.drawText(label, {
      x: 60,
      y,
      size: 9.5,
      font: fontBold,
      color: slate,
    });
    const maxLineChars = 58;
    const words = value.split(" ");
    let line = "";
    const lines: string[] = [];
    for (const w of words) {
      if ((line + " " + w).trim().length > maxLineChars) {
        lines.push(line.trim());
        line = w;
      } else {
        line = `${line} ${w}`.trim();
      }
    }
    if (line.trim()) lines.push(line.trim());

    for (let i = 0; i < lines.length; i++) {
      page.drawText(lines[i], {
        x: 205,
        y: y - i * 14,
        size: 10,
        font: fontRegular,
        color: charcoal,
      });
    }
    y -= Math.max(20, lines.length * 14 + 6);
  };

  // Service & Vehicle
  drawSectionHeading("SERVICE & VEHICLE");
  drawRow("Service Category", formatServiceName(booking.service));
  drawRow("Selected Vehicle", booking.vehicleName);
  drawRow("Inquiry Date", new Date(booking.createdAt).toLocaleString("en-GB"));
  y -= 10;

  // Customer Details
  drawSectionHeading("CUSTOMER INFORMATION");
  drawRow("Full Name", booking.customerName);
  drawRow("Phone / WhatsApp", booking.customerPhone);
  drawRow("Email Address", booking.customerEmail);
  drawRow("Residential Address", booking.customerAddress);
  drawRow("NIC / Passport No.", booking.nicOrPassport);
  y -= 10;

  // Trip / Event / Rental details
  if (booking.service === "rent-a-car") {
    drawSectionHeading("RENTAL DETAILS");
    drawRow(
      "Pickup Date & Time",
      booking.pickupDate ? `${booking.pickupDate}${booking.pickupTime ? ` at ${booking.pickupTime}` : ""}` : undefined
    );
    drawRow(
      "Return Date & Time",
      booking.returnDate ? `${booking.returnDate}${booking.returnTime ? ` at ${booking.returnTime}` : ""}` : undefined
    );
    drawRow("Pickup Location", booking.pickupLocation);
    drawRow("Return Location", booking.returnLocation);
  } else if (booking.service === "tourism") {
    drawSectionHeading("TOURISM TRIP DETAILS");
    drawRow("Trip Type", booking.tripType);
    drawRow("Passenger Count", booking.passengerCount);
    drawRow("Pickup Location", booking.pickupLocation);
    drawRow("Destination / Route", booking.destination);
    drawRow(
      "Travel Date",
      booking.pickupDate ? `${booking.pickupDate}${booking.pickupTime ? ` at ${booking.pickupTime}` : ""}` : undefined
    );
    drawRow("Return Date", booking.returnDate);
  } else {
    drawSectionHeading("EVENT & HIRE DETAILS");
    drawRow("Event Type", booking.eventType);
    drawRow("Event Date", booking.pickupDate);
    drawRow("Event Location", booking.eventLocation);
    drawRow("Pickup Location", booking.pickupLocation);
    drawRow("Required Duration", booking.duration);
  }
  drawRow("Additional Notes", booking.notes);
  y -= 10;

  // Document checklist (never embed ID images in summary PDF)
  if (booking.service === "rent-a-car") {
    drawSectionHeading("DOCUMENT UPLOAD CHECKLIST");
    if (booking.documents && booking.documents.length > 0) {
      for (const doc of booking.documents) {
        drawRow(doc.label, `Uploaded securely (${doc.originalName})`);
      }
    } else {
      drawRow("Identity Documents", "Not uploaded with inquiry (please bring/share on confirmation)");
    }
    page.drawText(
      "Security notice: For privacy protection, identity document images are never embedded in this PDF summary.",
      {
        x: 60,
        y: y - 4,
        size: 8.5,
        font: fontRegular,
        color: slate,
      }
    );
    y -= 28;
  }

  // Disclaimer Box
  page.drawRectangle({
    x: 48,
    y: Math.max(100, y - 56),
    width: width - 96,
    height: 52,
    color: lightBg,
    borderColor: border,
    borderWidth: 1,
  });
  page.drawText("IMPORTANT NOTICE", {
    x: 60,
    y: Math.max(100, y - 56) + 34,
    size: 8.5,
    font: fontBold,
    color: charcoal,
  });
  page.drawText(
    "This document summarizes your booking inquiry. Your booking is confirmed only after our team reviews",
    {
      x: 60,
      y: Math.max(100, y - 56) + 20,
      size: 8.5,
      font: fontRegular,
      color: slate,
    }
  );
  page.drawText(
    "availability, provides final pricing or quotation, and confirms with you via WhatsApp or telephone.",
    {
      x: 60,
      y: Math.max(100, y - 56) + 9,
      size: 8.5,
      font: fontRegular,
      color: slate,
    }
  );

  // Footer
  page.drawLine({
    start: { x: 48, y: 68 },
    end: { x: width - 48, y: 68 },
    thickness: 1,
    color: border,
  });
  page.drawText(`${settings.companyName}  |  ${settings.phone}  |  ${settings.email}`, {
    x: 48,
    y: 50,
    size: 8.5,
    font: fontRegular,
    color: slate,
  });
  page.drawText(settings.address, {
    x: 48,
    y: 36,
    size: 8,
    font: fontRegular,
    color: slate,
  });

  return pdfDoc.save();
}
