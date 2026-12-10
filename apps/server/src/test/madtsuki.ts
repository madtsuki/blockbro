import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JSONWebKeySet, type JWTPayload } from "jose";
import type { MadtsukiOptions } from "../auth/madtsuki.js";

export const TEST_ISSUER = "https://madtsuki.test/api/auth";
export const TEST_AUDIENCE = "https://blockbro.madtsuki.com";
export const TEST_CLIENT_ID = "blockbro-device";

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

export async function createTestIssuer(): Promise<TestIssuer> {
  const { publicKey, privateKey } = await generateKeyPair("EdDSA", { crv: "Ed25519" });
  const kid = "test-key";
  const jwks: JSONWebKeySet = { keys: [{ ...(await exportJWK(publicKey)), kid, alg: "EdDSA", use: "sig" }] };
  const options: MadtsukiOptions = {
    issuer: TEST_ISSUER,
    jwksUrl: `${TEST_ISSUER}/jwks`,
    audience: TEST_AUDIENCE,
    clientIds: [TEST_CLIENT_ID],
    keys: createLocalJWKSet(jwks),
  };
  async function accessToken(overrides: AccessTokenOverrides = {}): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    const claims: JWTPayload = {
      azp: overrides.azp ?? TEST_CLIENT_ID,
      scope: "openid profile offline_access",
      name: overrides.name ?? "Test Player",
    };
    return new SignJWT(claims)
      .setProtectedHeader({ alg: "EdDSA", typ: overrides.typ ?? "at+jwt", kid })
      .setIssuer(overrides.issuer ?? TEST_ISSUER)
      .setAudience(overrides.audience ?? [TEST_AUDIENCE, `${TEST_ISSUER}/oauth2/userinfo`])
      .setSubject(overrides.sub ?? "user-1")
      .setIssuedAt(now - 60)
      .setExpirationTime(now + (overrides.expiresIn ?? 3600))
      .sign(privateKey);
  }
  return { jwks, options, accessToken };
}
