import { createHash, randomBytes } from "node:crypto";

/** A new secret for an invite link (256 bits, URL-safe). */
export function generateInviteToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Only this hash is stored in the database, never the token itself. */
export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function isWellFormedInviteToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(token);
}
