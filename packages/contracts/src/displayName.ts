import { z } from "zod";

/**
 * Display names are public on leaderboards, so they are short, plain ASCII and pass a basic word
 * filter. New players get a generated pseudonym; these rules apply when a player picks their own.
 * Rules carried over from Kensai's `lib/displayName.ts`.
 */
export const DISPLAY_NAME_MIN = 3;
export const DISPLAY_NAME_MAX = 20;

const ALLOWED_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9 _-]*[A-Za-z0-9])?$/;

/** Names that could pass for staff. */
const RESERVED_PREFIXES = ["admin", "moderator", "official", "madtsuki"];

/** Matched anywhere in the normalized name. Long, unambiguous words only. */
const BLOCKED_SUBSTRINGS = ["fuck", "shit", "bitch", "nigger", "nigga", "faggot", "retard", "whore", "rapist", "nazi", "hitler"];

/** Matched only as a whole word, to avoid false positives inside normal words. */
const BLOCKED_WORDS = ["ass", "cunt", "cunts", "fag", "dick", "cock", "slut", "kkk", "rape"];

const LEET: Readonly<Record<string, string>> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "9": "g" };

function normalize(text: string): string {
  return [...text.toLowerCase()].map((character) => LEET[character] ?? character).join("");
}

export function containsBlockedWord(name: string): boolean {
  const normalized = normalize(name);
  const lettersOnly = normalized.replace(/[^a-z]/g, "");
  const squashed = lettersOnly.replace(/(.)\1+/g, "$1");
  if (BLOCKED_SUBSTRINGS.some((word) => lettersOnly.includes(word) || squashed.includes(word))) {
    return true;
  }
  return normalized
    .split(/[^a-z]+/)
    .filter((word) => word.length > 0)
    .some((word) => BLOCKED_WORDS.includes(word));
}

/** A display name a player picked: trimmed, inner spaces collapsed, then checked. */
export const displayNameSchema = z
  .string()
  .transform((raw) => raw.trim().replace(/\s+/g, " "))
  .pipe(
    z
      .string()
      .min(DISPLAY_NAME_MIN, `Names are ${DISPLAY_NAME_MIN} to ${DISPLAY_NAME_MAX} characters`)
      .max(DISPLAY_NAME_MAX, `Names are ${DISPLAY_NAME_MIN} to ${DISPLAY_NAME_MAX} characters`)
      .regex(ALLOWED_PATTERN, "Use letters, numbers, spaces, _ or -, starting and ending with a letter or number")
      .refine((name) => !RESERVED_PREFIXES.some((prefix) => name.toLowerCase().startsWith(prefix)), "That name is reserved")
      .refine((name) => !containsBlockedWord(name), "Please pick a different name"),
  );
