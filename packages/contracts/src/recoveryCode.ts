/**
 * Recovery codes restore a guest account on another device. Twenty Crockford base32 characters
 * (100 random bits) in groups of five: `7K3QM-X0V9D-PA2RT-H6WNB`. Typed by people, so reading one
 * ignores case, spaces and dashes, and accepts the letters Crockford maps to digits (I, L, O).
 */
export const RECOVERY_CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const RECOVERY_CODE_LENGTH = 20;
export const RECOVERY_CODE_GROUP = 5;

const CANONICAL_PATTERN = new RegExp(`^[${RECOVERY_CODE_ALPHABET}]{${RECOVERY_CODE_LENGTH}}$`);

/** The canonical form (twenty characters, no dashes), or undefined when `text` is not a code. */
export function normalizeRecoveryCode(text: string): string | undefined {
  const canonical = text
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/[IL]/g, "1")
    .replace(/O/g, "0");
  return CANONICAL_PATTERN.test(canonical) ? canonical : undefined;
}

/** The form shown to players: groups of five joined by dashes. */
export function formatRecoveryCode(canonical: string): string {
  const groups: string[] = [];
  for (let start = 0; start < canonical.length; start += RECOVERY_CODE_GROUP) {
    groups.push(canonical.slice(start, start + RECOVERY_CODE_GROUP));
  }
  return groups.join("-");
}
