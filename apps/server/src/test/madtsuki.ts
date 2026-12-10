import type { IncomingMessage } from "node:http";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JSONWebKeySet, type JWTPayload } from "jose";
import type { MadtsukiOptions } from "../auth/madtsuki.js";
import { listen } from "./listen.js";

export const TEST_ISSUER = "https://madtsuki.test/api/auth";
export const TEST_AUDIENCE = "https://blockbro.madtsuki.com";
export const TEST_CLIENT_ID = "blockbro-server";
export const TEST_CLIENT_SECRET = "test-secret";

/** A stand-in for madtsuki.com's signing key: an Ed25519 pair and its public JWKS. */
export interface TestIssuer {
  readonly jwks: JSONWebKeySet;
  /** Options that check tokens against this key without fetching anything. */
  readonly options: MadtsukiOptions;
  /** An access token as madtsuki.com issues one; `overrides` change claims or the header. */
  readonly accessToken: (overrides?: AccessTokenOverrides) => Promise<string>;
}

export interface AccessTokenOverrides {
  readonly sub?: string;
  readonly name?: string;
  readonly audience?: string | string[];
  readonly issuer?: string;
  readonly typ?: string;
  readonly azp?: string;
  /** Seconds from now; negative for a token that has expired. */
  readonly expiresIn?: number;
}

export async function createTestIssuer(issuer: string = TEST_ISSUER): Promise<TestIssuer> {
  const { publicKey, privateKey } = await generateKeyPair("EdDSA", { crv: "Ed25519" });
  const kid = "test-key";
  const jwks: JSONWebKeySet = { keys: [{ ...(await exportJWK(publicKey)), kid, alg: "EdDSA", use: "sig" }] };
  const options: MadtsukiOptions = {
    issuer,
    jwksUrl: `${issuer}/jwks`,
    audience: TEST_AUDIENCE,
    clientId: TEST_CLIENT_ID,
    clientSecret: TEST_CLIENT_SECRET,
    keys: createLocalJWKSet(jwks),
  };
  async function accessToken(overrides: AccessTokenOverrides = {}): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    const claims: JWTPayload = {
      azp: overrides.azp ?? TEST_CLIENT_ID,
      scope: "openid profile",
      name: overrides.name ?? "Test Player",
    };
    return new SignJWT(claims)
      .setProtectedHeader({ alg: "EdDSA", typ: overrides.typ ?? "at+jwt", kid })
      .setIssuer(overrides.issuer ?? issuer)
      .setAudience(overrides.audience ?? [TEST_AUDIENCE, `${issuer}/oauth2/userinfo`])
      .setSubject(overrides.sub ?? "user-1")
      .setIssuedAt(now - 60)
      .setExpirationTime(now + (overrides.expiresIn ?? 3600))
      .sign(privateKey);
  }
  return { jwks, options, accessToken };
}

/** One request the stand-in madtsuki.com received. */
export interface MadtsukiRequest {
  readonly path: string;
  readonly authorization: string | undefined;
  readonly form: Readonly<Record<string, string>>;
}

/** An answer the stand-in gives: an HTTP status and a JSON body. */
export interface MadtsukiAnswer {
  readonly status: number;
  readonly body: unknown;
}

/**
 * A local madtsuki.com: `/api/auth/device/code`, `/api/auth/oauth2/token` and `/api/auth/jwks`.
 * Each device code it hands out is `device-<n>`; the token endpoint gives the answers in `tokens`
 * for that code in turn (the last one again and again), `authorization_pending` before any are set.
 */
export interface FakeMadtsuki {
  readonly issuer: TestIssuer;
  /** Options pointing at this server, which fetch the keys from its JWKS. */
  readonly options: MadtsukiOptions;
  readonly requests: MadtsukiRequest[];
  /** Answers for the token endpoint, by device code. */
  readonly tokens: Map<string, MadtsukiAnswer[]>;
  /** Set `answer` to replace the device/code answer. */
  readonly device: { answer: MadtsukiAnswer | undefined };
  /** The device/code answer for the n-th code. */
  readonly deviceCode: (count: number) => Record<string, unknown>;
  /** Approves `deviceCode`: its next poll gets an access token with `overrides`. */
  readonly approve: (deviceCode: string, overrides?: AccessTokenOverrides) => Promise<void>;
  readonly close: () => Promise<void>;
}

export async function startFakeMadtsuki(): Promise<FakeMadtsuki> {
  let issued = 0;
  const requests: MadtsukiRequest[] = [];
  const tokens = new Map<string, MadtsukiAnswer[]>();
  let jwks: JSONWebKeySet = { keys: [] };
  const deviceCode = (count: number): Record<string, unknown> => ({
    device_code: `device-${count}`,
    user_code: `CODE-${count}`,
    verification_uri: "https://madtsuki.test/device",
    verification_uri_complete: `https://madtsuki.test/device?user_code=CODE-${count}`,
    interval: 0,
    expires_in: 1800,
  });
  const device: { answer: MadtsukiAnswer | undefined } = { answer: undefined };
  const server = await listen((request, response) => {
    void readForm(request).then((form) => {
      const path = request.url ?? "";
      requests.push({ path, authorization: request.headers.authorization, form });
      let answer: MadtsukiAnswer;
      if (path === "/api/auth/jwks") {
        answer = { status: 200, body: jwks };
      } else if (path === "/api/auth/device/code") {
        issued += 1;
        answer = device.answer ?? { status: 200, body: deviceCode(issued) };
      } else if (path === "/api/auth/oauth2/token") {
        const queued = tokens.get(form.device_code ?? "") ?? [];
        answer = (queued.length > 1 ? queued.shift() : queued[0]) ?? { status: 400, body: { error: "authorization_pending" } };
      } else {
        answer = { status: 404, body: { error: "not_found" } };
      }
      response.statusCode = answer.status;
      response.setHeader("content-type", "application/json");
      response.end(JSON.stringify(answer.body));
    });
  });
  const issuer = await createTestIssuer(`${server.url}/api/auth`);
  jwks = issuer.jwks;
  const { options } = issuer;
  return {
    issuer,
    options: {
      issuer: options.issuer,
      jwksUrl: options.jwksUrl,
      audience: options.audience,
      clientId: options.clientId,
      clientSecret: options.clientSecret,
    },
    requests,
    tokens,
    device,
    deviceCode,
    approve: async (code, overrides) => {
      tokens.set(code, [{ status: 200, body: { access_token: await issuer.accessToken(overrides), token_type: "Bearer", expires_in: 3600 } }]);
    },
    close: server.close,
  };
}

async function readForm(request: IncomingMessage): Promise<Record<string, string>> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  return Object.fromEntries(new URLSearchParams(Buffer.concat(chunks).toString("utf8")));
}
