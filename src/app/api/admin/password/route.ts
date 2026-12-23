import { NextResponse } from "next/server";
import { z } from "zod";
import {
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_OPTIONS,
  createSessionToken,
  getAdminSession,
  hashPassword,
  passwordFingerprint,
  verifyPassword,
} from "@/lib/auth";
import { addActivity, readDb, writeDb } from "@/lib/store";
import { clearFailures, clientIp, recordFailure, retryAfter } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

const schema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(10, "Use at least 10 characters.").max(200),
});

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }
  const { currentPassword, newPassword } = parsed.data;
  const id = `${clientIp(request)}|${session.userId}`;

  if ((await retryAfter("pw", id)) > 0) {
    return NextResponse.json({ error: "Too many attempts. Try again in a few minutes." }, { status: 429 });
  }

  const db = await readDb();
  const user = db.users.find((u) => u.id === session.userId);
  if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
    await recordFailure("pw", id, 5);
    return NextResponse.json({ error: "Your current password is not correct." }, { status: 400 });
  }
  if (newPassword === currentPassword) {
    return NextResponse.json({ error: "Choose a password different from the current one." }, { status: 400 });
  }
  await clearFailures("pw", id);

  user.passwordHash = hashPassword(newPassword);
  addActivity(db, session.name, "Password Changed", "Account", "Changed the admin password.");
  await writeDb(db);

  // Every other signed-in device is signed out; this one stays signed in.
  const token = createSessionToken({
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    ph: passwordFingerprint(user.passwordHash),
  });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, token, SESSION_COOKIE_OPTIONS);
  return response;
}
