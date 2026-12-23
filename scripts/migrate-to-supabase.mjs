#!/usr/bin/env node
/**
 * One-time import of your LOCAL data (data/db.json and uploads/) into Supabase.
 *
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... ADMIN_EMAIL=... ADMIN_PASSWORD=... \
 *     node scripts/migrate-to-supabase.mjs [--force]
 *
 * - Photos in uploads/ are uploaded to the "media" bucket and their addresses are rewritten.
 * - The admin account is replaced by ADMIN_EMAIL / ADMIN_PASSWORD (the old local login is NOT copied).
 * - Refuses to overwrite existing cloud data unless you pass --force.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const URL_ = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const BUCKET = process.env.SUPABASE_MEDIA_BUCKET || "media";
const EMAIL = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const PASSWORD = process.env.ADMIN_PASSWORD || "";
const force = process.argv.includes("--force");

function fail(msg) {
  console.error("\n" + msg + "\n");
  process.exit(1);
}
if (!URL_ || !KEY) fail("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
if (!EMAIL || PASSWORD.length < 10) fail("Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 10 characters).");

const dbPath = path.join(process.cwd(), "data", "db.json");
if (!fs.existsSync(dbPath)) fail("data/db.json not found. Run this from the project folder.");

const H = (extra = {}) => ({ apikey: KEY, Authorization: `Bearer ${KEY}`, ...extra });

const existing = await fetch(`${URL_}/rest/v1/site_data?key=eq.main&select=key`, { headers: H() });
if (!existing.ok) fail(`Could not reach Supabase (${existing.status}). Did you run supabase/schema.sql?`);
if ((await existing.json()).length && !force) {
  fail("Cloud data already exists. Re-run with --force to replace it.");
}

let json = fs.readFileSync(dbPath, "utf8");
const names = [...new Set([...json.matchAll(/\/api\/media\/([a-f0-9]{16}\.(?:jpg|png|webp))/g)].map((m) => m[1]))];
let moved = 0;
const mime = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

for (const name of names) {
  const file = path.join(process.cwd(), "uploads", name);
  if (!fs.existsSync(file)) {
    console.warn(`  skipped (file missing): ${name}`);
    continue;
  }
  const res = await fetch(`${URL_}/storage/v1/object/${BUCKET}/${name}`, {
    method: "POST",
    headers: H({ "Content-Type": mime[name.split(".").pop()], "x-upsert": "true" }),
    body: fs.readFileSync(file),
  });
  if (!res.ok) fail(`Upload failed for ${name} (${res.status}).`);
  json = json.split(`/api/media/${name}`).join(`${URL_}/storage/v1/object/public/${BUCKET}/${name}`);
  moved += 1;
  console.log(`  uploaded ${name}`);
}

const db = JSON.parse(json);
const salt = crypto.randomBytes(16);
const hash = crypto.scryptSync(PASSWORD, salt, 64);
db.users = [
  {
    id: db.users?.[0]?.id || "user-admin-1",
    email: EMAIL,
    name: db.users?.[0]?.name || "GA Tours Administrator",
    role: "Super Admin",
    passwordHash: `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`,
  },
];

const res = await fetch(`${URL_}/rest/v1/site_data?on_conflict=key`, {
  method: "POST",
  headers: H({ "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" }),
  body: JSON.stringify({ key: "main", value: db, updated_at: new Date().toISOString() }),
});
if (!res.ok) fail(`Saving the data failed (${res.status}): ${await res.text()}`);

console.log(`\nDone. ${moved} photo(s) moved. Sign in with ${EMAIL}.\n`);
