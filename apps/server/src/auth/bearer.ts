/**
 * Reads `Authorization: Bearer <token>`, ported from the Unity-era API's `bearerToken`
 * (`api/src/auth/session.ts`).
 */
export class BearerTokenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BearerTokenError";
  }
}

export function bearerToken(header: string | undefined): string {
  if (!header) {
    throw new BearerTokenError("missing bearer token");
  }
  if (!header.startsWith("Bearer ")) {
    throw new BearerTokenError("missing bearer prefix");
  }
  const token = header.slice("Bearer ".length).trim();
  if (!token) {
    throw new BearerTokenError("missing bearer token");
  }
  return token;
}
