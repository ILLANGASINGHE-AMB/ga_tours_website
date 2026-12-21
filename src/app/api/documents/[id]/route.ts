import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { readDb, PRIVATE_DOCS_DIR } from "@/lib/store";
import { getAdminSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized. Admin sign-in required to access private documents." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const db = readDb();
  let foundDoc = null;
  for (const booking of db.bookings) {
    const match = booking.documents.find((d) => d.id === id);
    if (match) {
      foundDoc = match;
      break;
    }
  }

  if (!foundDoc) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const filePath = path.join(PRIVATE_DOCS_DIR, path.basename(foundDoc.storedName));
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: "Document file missing from private storage" }, { status: 404 });
  }

  const data = fs.readFileSync(filePath);
  return new NextResponse(data, {
    status: 200,
    headers: {
      "Content-Type": foundDoc.mimeType,
      "Content-Disposition": `inline; filename="${foundDoc.originalName.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
