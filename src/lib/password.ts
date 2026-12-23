import crypto from "crypto";

/** New format: scrypt$<random salt>$<hash>. Every password gets its own salt. */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

/** Hashes made before per-user salts existed. They still verify, and are upgraded at the next login. */
export function isLegacyHash(stored: string): boolean {
  return !stored.startsWith("scrypt$");
}

export function verifyPassword(password: string, stored: string): boolean {
  let salt: Buffer | string;
  let expected: Buffer;
  if (isLegacyHash(stored)) {
    salt = "ga_tours_salt_v1";
    expected = Buffer.from(stored, "hex");
  } else {
    const [, saltHex, hashHex] = stored.split("$");
    if (!saltHex || !hashHex) return false;
    salt = Buffer.from(saltHex, "hex");
    expected = Buffer.from(hashHex, "hex");
  }
  const actual = crypto.scryptSync(password, salt, 64);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

/** Short fingerprint of the stored password; sessions stop working when the password changes. */
export function passwordFingerprint(stored: string): string {
  return crypto.createHash("sha256").update(stored).digest("hex").slice(0, 12);
}
