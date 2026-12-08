import { createHash, randomBytes } from "node:crypto";

const TOKEN_BYTES = 32;

/** A new bearer token: 32 random bytes, base64url (43 characters). Shown to the client once. */
export function generateToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

/**
 * SHA-256 of a token or recovery code, hex encoded: the only form the database keeps. Both are
 * random (256 and 100 bits), so an unsalted fast hash cannot be reversed by guessing.
 */
export function hashSecret(secret: string): string {
  return createHash("sha256").update(secret, "utf8").digest("hex");
}
