import { sql, type SQL, type SQLWrapper } from "drizzle-orm";

/**
 * Postgres `count` and `sum` return bigint, which node-postgres hands over as a string ("3") and
 * PGlite as a number or a BigInt, and Drizzle's own `sum()` types as a string. The API sends
 * numbers as JSON numbers (.agents/rules/server.md), so aggregates go through these helpers.
 */
export function toSafeInteger(value: unknown): number {
  if (typeof value === "number" && Number.isSafeInteger(value)) {
    return value;
  }
  if (typeof value === "bigint" && value >= BigInt(Number.MIN_SAFE_INTEGER) && value <= BigInt(Number.MAX_SAFE_INTEGER)) {
    return Number(value);
  }
  if (typeof value === "string" && /^-?\d{1,16}$/.test(value)) {
    const number = Number(value);
    if (Number.isSafeInteger(number)) {
      return number;
    }
  }
  throw new TypeError(`Expected a safe integer from the database, got ${typeof value} ${String(value)}`);
}

/** `count(*)` as a number. */
export function countRows(): SQL<number> {
  return sql<number>`count(*)`.mapWith(toSafeInteger);
}

/** `sum(expression)` as a number, 0 over no rows. */
export function sumOf(expression: SQLWrapper): SQL<number> {
  return sql<number>`coalesce(sum(${expression}), 0)`.mapWith(toSafeInteger);
}
