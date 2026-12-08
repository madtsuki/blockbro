import type { ErrorCode, ErrorResponse } from "@blockbro/contracts";

/**
 * An error the client caused, answered with its HTTP status and an `errorResponseSchema` body.
 * The status is the truth (.agents/rules/server.md); the code says which case it was. Anything
 * thrown that is not an HttpError is a bug and answers 500.
 */
export class HttpError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly headers: Readonly<Record<string, string>>;

  constructor(statusCode: number, code: ErrorCode, message: string, headers: Readonly<Record<string, string>> = {}) {
    super(message);
    this.name = "HttpError";
    this.statusCode = statusCode;
    this.code = code;
    this.headers = headers;
  }
}

export function badRequest(message: string): HttpError {
  return new HttpError(400, "bad_request", message);
}

export function unauthorized(message: string): HttpError {
  return new HttpError(401, "unauthorized", message, { "www-authenticate": "Bearer" });
}

/** Also the answer for someone else's resource, so ids cannot be probed. */
export function notFound(message: string): HttpError {
  return new HttpError(404, "not_found", message);
}

export function conflict(message: string): HttpError {
  return new HttpError(409, "conflict", message);
}

export function payloadTooLarge(message: string): HttpError {
  return new HttpError(413, "payload_too_large", message);
}

/** A well-formed run the server refused, such as a log that does not replay to the claimed time. */
export function runRejected(message: string): HttpError {
  return new HttpError(422, "run_rejected", message);
}

export function rateLimited(retryAfterSeconds: number): HttpError {
  const seconds = Math.max(1, Math.ceil(retryAfterSeconds));
  return new HttpError(429, "rate_limited", `Too many requests; try again in ${seconds} s.`, { "retry-after": String(seconds) });
}

export function errorBody(code: ErrorCode, message: string): ErrorResponse {
  return { error: { code, message } };
}

/** The error code for a status Fastify chose itself, such as 413 for a body over the limit. */
export function errorCodeForStatus(statusCode: number): ErrorCode {
  switch (statusCode) {
    case 401:
      return "unauthorized";
    case 404:
      return "not_found";
    case 409:
      return "conflict";
    case 413:
      return "payload_too_large";
    case 429:
      return "rate_limited";
    default:
      return statusCode >= 500 ? "internal" : "bad_request";
  }
}
