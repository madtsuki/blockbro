import { createRemoteJWKSet, errors, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from "jose";

/**
 * Sign-in with madtsuki.com, an OAuth 2.0 / OpenID Connect provider (Better Auth's
 * oauth-provider). The game gets an access token through the device flow, asking for BlockBro's
 * resource; the token is a JWT signed with the keys madtsuki.com publishes at its JWKS URL. The
 * server checks the signature, issuer, audience, `typ` and expiry, and takes the user id from `sub`.
 */
export interface MadtsukiOptions {
  /** `iss` of madtsuki.com's tokens, e.g. `https://madtsuki.com/api/auth`. */
  readonly issuer: string;
  /** Where madtsuki.com publishes its signing keys, e.g. `https://madtsuki.com/api/auth/jwks`. */
  readonly jwksUrl: string;
  /** BlockBro's resource identifier, which must be in `aud`: `https://blockbro.madtsuki.com`. */
  readonly audience: string;
  /** The madtsuki OAuth clients that may sign in to BlockBro (`azp`); empty allows any. */
  readonly clientIds: readonly string[];
  /** The signing keys; tests pass a local set. Defaults to the JWKS URL, fetched and cached. */
  readonly keys?: JWTVerifyGetKey;
}

/** Who a madtsuki access token belongs to. */
export interface MadtsukiIdentity {
  /** The madtsuki.com user id (`sub`). */
  readonly userId: string;
  /** The `name` claim (with the `profile` scope), if any. Untrusted text. */
  readonly name: string | undefined;
}

/** The token is not a valid BlockBro access token from madtsuki.com (the server answers 401). Any
 * other failure means madtsuki.com could not be asked for its keys. */
export class MadtsukiTokenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MadtsukiTokenError";
  }
}

/** jose errors that mean the token itself is bad, not that the keys could not be fetched. */
const TOKEN_ERRORS = [
  errors.JWTExpired,
  errors.JWTClaimValidationFailed,
  errors.JWTInvalid,
  errors.JWSInvalid,
  errors.JWSSignatureVerificationFailed,
  errors.JWKSNoMatchingKey,
  errors.JWKSMultipleMatchingKeys,
  errors.JOSEAlgNotAllowed,
  errors.JOSENotSupported,
] as const;

/** Checks madtsuki access tokens. Make one per process so the fetched keys stay cached. */
export class MadtsukiVerifier {
  private readonly options: MadtsukiOptions;
  private readonly keys: JWTVerifyGetKey;

  constructor(options: MadtsukiOptions) {
    this.options = options;
    this.keys = options.keys ?? createRemoteJWKSet(new URL(options.jwksUrl), { timeoutDuration: 10_000 });
  }

  /** The identity in a valid token; throws MadtsukiTokenError for a bad one. */
  async verify(accessToken: string): Promise<MadtsukiIdentity> {
    const payload = await this.verifiedPayload(accessToken);
    const userId = payload.sub;
    if (typeof userId !== "string" || userId === "" || userId.length > 255) {
      throw new MadtsukiTokenError("token has no usable sub");
    }
    const clientId = payload.azp;
    if (this.options.clientIds.length > 0 && (typeof clientId !== "string" || !this.options.clientIds.includes(clientId))) {
      throw new MadtsukiTokenError("token was issued to a client BlockBro does not accept");
    }
    return { userId, name: typeof payload.name === "string" ? payload.name : undefined };
  }

  private async verifiedPayload(accessToken: string): Promise<JWTPayload> {
    try {
      const { payload } = await jwtVerify(accessToken, this.keys, {
        issuer: this.options.issuer,
        audience: this.options.audience,
        typ: "at+jwt",
        requiredClaims: ["sub", "azp", "exp"],
      });
      return payload;
    } catch (error) {
      if (TOKEN_ERRORS.some((type) => error instanceof type)) {
        throw new MadtsukiTokenError(error instanceof Error ? error.message : "invalid token");
      }
      throw error;
    }
  }
}
