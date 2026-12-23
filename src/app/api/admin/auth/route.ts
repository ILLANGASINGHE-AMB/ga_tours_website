import { NextResponse } from "next/server";
import { readDb, writeDb } from "@/lib/store";
import {
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_OPTIONS,
  createSessionToken,
  hashPassword,
  isLegacyHash,
  passwordFingerprint,
  verifyPassword,
} from "@/lib/auth";
import { IS_SERVERLESS, USE_SUPABASE } from "@/lib/backend";
import { clearFailures, clientIp, recordFailure, retryAfter } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

const MAX_PER_ACCOUNT = 5;
const MAX_PER_IP = 20;
// Compared against when the email is unknown so a missing account takes as long as a wrong password.
const DUMMY_HASH = hashPassword("dummy-password-for-timing");

export async function POST(request: Request) {
  if (IS_SERVERLESS && !USE_SUPABASE) {
    return NextResponse.json(
      { error: "Cloud storage is not configured. Add the Supabase settings in Vercel, then redeploy." },
      { status: 503 }
    );
  }
  try {
    const body = (await request.json()) as { email?: string; password?: string };
    const email = (body.email || "").trim().toLowerCase().slice(0, 200);
    const password = (body.password || "").slice(0, 200);
    const ip = clientIp(request);

    const wait = Math.max(await retryAfter("ip", ip), await retryAfter("acct", `${ip}|${email}`));
    if (wait > 0) {
      return NextResponse.json(
        { error: `Too many failed attempts. Try again in ${Math.ceil(wait / 60)} minute(s).` },
        { status: 429, headers: { "Retry-After": String(wait) } }
      );
    }

    const db = await readDb();
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    const ok = verifyPassword(password, user ? user.passwordHash : DUMMY_HASH) && Boolean(user);

    // A live site never accepts the old built-in starter password.
    const isStarter =
      ok && process.env.NODE_ENV === "production" && verifyPassword("GATours@2026", user!.passwordHash);

    if (!user || !ok || isStarter) {
      await recordFailure("acct", `${ip}|${email}`, MAX_PER_ACCOUNT);
      await recordFailure("ip", ip, MAX_PER_IP);
      return NextResponse.json(
        {
          error: isStarter
            ? "The starter password is disabled on the live site. Reset the admin password."
            : "Invalid email or password.",
        },
        { status: 401 }
      );
    }

    await clearFailures("acct", `${ip}|${email}`);

    if (isLegacyHash(user.passwordHash)) {
      user.passwordHash = hashPassword(password); // upgrade to a per-user salt
      await writeDb(db);
    }

    const token = createSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      ph: passwordFingerprint(user.passwordHash),
    });

    const response = NextResponse.json({
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    });
    response.cookies.set(SESSION_COOKIE_NAME, token, SESSION_COOKIE_OPTIONS);
    return response;
  } catch {
    return NextResponse.json({ error: "Authentication error." }, { status: 400 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", { ...SESSION_COOKIE_OPTIONS, maxAge: 0 });
  return response;
}
