import { z } from "zod";
import { MAX_LEVEL_RUN_TICKS } from "../limits.js";

/** Ids are UUIDs. Player ids are public and pseudonymous; tokens are separate secrets. */
export const uuidSchema = z.uuid();

/** Timestamps travel as ISO 8601 UTC strings, e.g. `2026-12-07T21:50:00.000Z`. */
export const timestampSchema = z.iso.datetime();

/** A level run's time in ticks at 60 per second. A JSON integer: never a string, never a float. */
export const ticksSchema = z.number().int().min(1).max(MAX_LEVEL_RUN_TICKS);

export const countSchema = z.number().int().min(0);

/** The `code` of every error response. The HTTP status is the truth; the code says which case. */
export const ERROR_CODES = [
  "bad_request",
  "unauthorized",
  "not_found",
  "conflict",
  "payload_too_large",
  "run_rejected",
  "rate_limited",
  "internal",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

/** The body of every 4xx and 5xx response. */
export const errorResponseSchema = z.strictObject({
  error: z.strictObject({
    code: z.enum(ERROR_CODES),
    message: z.string(),
  }),
});
export type ErrorResponse = z.infer<typeof errorResponseSchema>;

/** A whole number in a query string: digits only, so `12,5` or `1e3` are refused. */
export function queryIntegerSchema(min: number, max: number) {
  return z
    .string()
    .regex(/^\d{1,9}$/, "Expected a whole number")
    .transform(Number)
    .pipe(z.number().int().min(min).max(max));
}

export const pageQuerySchema = z.object({
  limit: queryIntegerSchema(1, 100).default(20),
  offset: queryIntegerSchema(0, 100_000).default(0),
});
export type PageQuery = z.infer<typeof pageQuerySchema>;
