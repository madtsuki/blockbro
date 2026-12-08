import { randomInt } from "node:crypto";
import { formatRecoveryCode, RECOVERY_CODE_ALPHABET, RECOVERY_CODE_LENGTH } from "@blockbro/contracts";
import { hashSecret } from "./tokens.js";

export interface RecoveryCode {
  /** Shown to the player once, in groups: `7K3QM-X0V9D-PA2RT-H6WNB`. */
  readonly code: string;
  /** What the database keeps: the hash of the canonical form. */
  readonly hash: string;
}

/** A new recovery code: twenty Crockford base32 characters, 100 random bits. */
export function generateRecoveryCode(): RecoveryCode {
  let canonical = "";
  for (let index = 0; index < RECOVERY_CODE_LENGTH; index += 1) {
    canonical += RECOVERY_CODE_ALPHABET.charAt(randomInt(RECOVERY_CODE_ALPHABET.length));
  }
  return { code: formatRecoveryCode(canonical), hash: hashRecoveryCode(canonical) };
}

/** `canonical` as `normalizeRecoveryCode` returns it. */
export function hashRecoveryCode(canonical: string): string {
  return hashSecret(canonical);
}
