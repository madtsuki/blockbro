import type { z } from "zod";
import { badRequest } from "./errors.js";

export type RequestPart = "body" | "query" | "params";

const MAX_LISTED_ISSUES = 5;

/**
 * Parses part of a request with its contract schema; a mismatch is the client's error (400) and
 * the message names each field, e.g. `body.ticks: Invalid input: expected number, received string`.
 * Other Zod failures are the server's own bugs and answer 500.
 */
export function parseRequest<Schema extends z.ZodType>(schema: Schema, value: unknown, part: RequestPart): z.output<Schema> {
  const result = schema.safeParse(value);
  if (result.success) {
    return result.data;
  }
  const issues = result.error.issues
    .slice(0, MAX_LISTED_ISSUES)
    .map((issue) => `${[part, ...issue.path.map(String)].join(".")}: ${issue.message}`);
  throw badRequest(issues.join("; "));
}
