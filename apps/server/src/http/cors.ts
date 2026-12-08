import cors from "@fastify/cors";
import type { FastifyInstance } from "fastify";
import { z } from "zod";

/**
 * Cross-origin access for hosts of the web build other than our own site (itch.io), from Kensai's
 * pattern. Clients send a bearer token, never cookies, so responses never allow credentials, and
 * a bare `*` is not accepted (.agents/rules/server.md).
 */

/** An origin (`https://blockbro.madtsuki.com`), or one with `*.` before the host for any subdomain
 * (`https://*.itch.zone`). */
export const originPatternSchema = z
  .string()
  .regex(/^https?:\/\/(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)*(:\d{1,5})?$/, "Expected an origin such as https://example.com or https://*.example.com");

/** CORS_ALLOWED_ORIGINS: a comma-separated list. */
export function parseAllowedOrigins(value: string): string[] {
  return value
    .split(",")
    .map((entry) => entry.trim().replace(/\/+$/, "").toLowerCase())
    .filter((entry) => entry.length > 0);
}

export function isOriginAllowed(origin: string, allowed: readonly string[]): boolean {
  const actual = originParts(origin);
  if (actual === undefined) {
    return false;
  }
  return allowed.some((pattern) => {
    const wildcard = /^([a-z]+:)\/\/\*\.(.+)$/.exec(pattern);
    if (wildcard !== null) {
      const [, protocol, suffix] = wildcard;
      return actual.protocol === protocol && actual.host.endsWith(`.${suffix ?? ""}`);
    }
    const expected = originParts(pattern);
    return expected !== undefined && expected.protocol === actual.protocol && expected.host === actual.host;
  });
}

function originParts(origin: string): { protocol: string; host: string } | undefined {
  try {
    const url = new URL(origin);
    return { protocol: url.protocol, host: url.host.toLowerCase() };
  } catch {
    return undefined;
  }
}

export async function registerCors(app: FastifyInstance, allowed: readonly string[]): Promise<void> {
  await app.register(cors, {
    origin: (origin, callback) => {
      callback(null, origin !== undefined && isOriginAllowed(origin, allowed));
    },
    methods: ["GET", "POST", "PATCH", "DELETE"],
    allowedHeaders: ["Authorization", "Content-Type"],
    exposedHeaders: ["Retry-After"],
    credentials: false,
    maxAge: 600,
  });
}
