/**
 * True when a database error, or one it wraps (Drizzle puts the driver's error in `cause`), is
 * Postgres refusing a duplicate in a unique column (SQLSTATE 23505).
 */
export function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && typeof current === "object" && current !== null; depth += 1) {
    if ("code" in current && current.code === "23505") {
      return true;
    }
    current = "cause" in current ? current.cause : undefined;
  }
  return false;
}
