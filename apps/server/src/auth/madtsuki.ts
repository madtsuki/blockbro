import { createRemoteJWKSet, errors, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from "jose";
// undici's own fetch rather than the global one, as in steam.ts: Vercel's type check sees the
// global Response as an empty type, without `ok`, `status` or `json()`.
import { fetch, type Response } from "undici";
import { z } from "zod";

/**
 * Sign-in with madtsuki.com, an OAuth 2.0 / OpenID Connect provider (Better Auth's
 * oauth-provider). The server is BlockBro's confidential OAuth client: it runs the device flow
 * (RFC 8628) for the game, asking for BlockBro's resource, and authenticates to madtsuki.com with
 * its client secret. The game never sees the device code, the secret or madtsuki's tokens. The
 * access token is a JWT signed with the keys madtsuki.com publishes at its JWKS URL; the server
 * checks the signature, issuer, audience, `typ`, client and expiry, and takes the user id from
 * `sub`.
 */
export interface MadtsukiOptions {
  /** `iss` of madtsuki.com's tokens, e.g. `https://madtsuki.com/api/auth`. */
  readonly issuer: string;
  /** Where madtsuki.com publishes its signing keys, e.g. `https://madtsuki.com/api/auth/jwks`. */
  readonly jwksUrl: string;
  /** BlockBro's resource identifier, which must be in `aud`: `https://blockbro.madtsuki.com`. */
  readonly audience: string;
  /** BlockBro's OAuth client id on madtsuki.com; tokens must carry it in `azp`. */
  readonly clientId: string;
  /** BlockBro's client secret. Sent only to madtsuki.com, never logged. */
  readonly clientSecret: string;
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

/** The token is not a valid BlockBro access token from madtsuki.com. */
export class MadtsukiTokenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MadtsukiTokenError";
  }
}

/**
 * madtsuki.com could not be reached or answered outside the protocol, or refused BlockBro's
 * client: a fault on our side or theirs, never the player's (the server answers 502 and logs it).
 * The message names the status and OAuth error code only, never the request.
 */
export class MadtsukiUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MadtsukiUnavailableError";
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

  /**
   * The identity in a valid token; throws MadtsukiTokenError for a bad one and
   * MadtsukiUnavailableError when the signing keys cannot be fetched.
   */
  async verify(accessToken: string): Promise<MadtsukiIdentity> {
    const payload = await this.verifiedPayload(accessToken);
    const userId = payload.sub;
    if (typeof userId !== "string" || userId === "" || userId.length > 255) {
      throw new MadtsukiTokenError("token has no usable sub");
    }
    if (payload.azp !== this.options.clientId) {
      throw new MadtsukiTokenError("token was issued to another client");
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
      throw new MadtsukiUnavailableError(`signing keys unavailable: ${error instanceof Error ? error.message : "unknown error"}`);
    }
  }
}

/** The scopes BlockBro asks for: who the player is, and their name for a new player. */
export const MADTSUKI_SCOPE = "openid profile";
const DEVICE_GRANT = "urn:ietf:params:oauth:grant-type:device_code";
/** How long one request to madtsuki.com may take. */
const MADTSUKI_TIMEOUT_MS = 10_000;
/** RFC 8628's interval when the answer gives none, and what `slow_down` adds. */
export const DEVICE_POLL_INTERVAL_SECONDS = 5;

/** A device sign-in madtsuki.com started (RFC 8628 §3.2). */
export interface DeviceAuthorization {
  /** Secret: only the server polls with it. */
  readonly deviceCode: string;
  readonly userCode: string;
  readonly verificationUri: string;
  readonly verificationUriComplete: string;
  readonly interval: number;
  readonly expiresIn: number;
}

/** What one poll of the token endpoint said (RFC 8628 §3.5). */
export type DevicePoll =
  | { readonly outcome: "token"; readonly accessToken: string }
  | { readonly outcome: "pending" }
  | { readonly outcome: "slow_down" }
  | { readonly outcome: "denied" }
  | { readonly outcome: "expired" };

const deviceAuthorizationAnswerSchema = z.object({
  device_code: z.string().min(1).max(1024),
  user_code: z.string().min(1).max(64),
  verification_uri: z.url({ protocol: /^https?$/ }),
  verification_uri_complete: z.url({ protocol: /^https?$/ }).optional(),
  interval: z.number().int().min(0).max(3600).optional(),
  expires_in: z.number().int().min(1).max(86_400),
});

const tokenAnswerSchema = z.object({ access_token: z.string().min(1).max(16_384) });
const errorAnswerSchema = z.object({ error: z.string() });

/** BlockBro's OAuth client on madtsuki.com: starts device sign-ins and polls for their tokens. */
export class MadtsukiClient {
  private readonly options: MadtsukiOptions;

  constructor(options: MadtsukiOptions) {
    this.options = options;
  }

  /** Asks madtsuki.com for a code the player approves at its device page. */
  async startDevice(): Promise<DeviceAuthorization> {
    const answer = await this.post("/device/code", { scope: MADTSUKI_SCOPE, resource: this.options.audience });
    const parsed = answer.ok ? deviceAuthorizationAnswerSchema.safeParse(answer.body) : undefined;
    if (parsed === undefined || !parsed.success) {
      throw new MadtsukiUnavailableError(`device/code answered ${answer.status} ${oauthError(answer.body)}`);
    }
    const authorization = parsed.data;
    const complete = new URL(authorization.verification_uri);
    complete.searchParams.set("user_code", authorization.user_code);
    return {
      deviceCode: authorization.device_code,
      userCode: authorization.user_code,
      verificationUri: authorization.verification_uri,
      verificationUriComplete: authorization.verification_uri_complete ?? complete.toString(),
      interval: authorization.interval ?? DEVICE_POLL_INTERVAL_SECONDS,
      expiresIn: authorization.expires_in,
    };
  }

  /** Asks madtsuki.com once whether the player has approved `deviceCode`. */
  async poll(deviceCode: string): Promise<DevicePoll> {
    const answer = await this.post("/oauth2/token", { grant_type: DEVICE_GRANT, device_code: deviceCode });
    if (answer.ok) {
      const token = tokenAnswerSchema.safeParse(answer.body);
      if (!token.success) {
        throw new MadtsukiUnavailableError(`oauth2/token answered ${answer.status} without an access token`);
      }
      return { outcome: "token", accessToken: token.data.access_token };
    }
    const error = oauthError(answer.body);
    switch (error) {
      case "authorization_pending":
        return { outcome: "pending" };
      case "slow_down":
        return { outcome: "slow_down" };
      case "access_denied":
        return { outcome: "denied" };
      // invalid_grant: the code was already used, or madtsuki.com no longer has it.
      case "expired_token":
      case "invalid_grant":
        return { outcome: "expired" };
      default:
        throw new MadtsukiUnavailableError(`oauth2/token answered ${answer.status} ${error}`);
    }
  }

  /** POSTs a form to the issuer, authenticated with client_secret_basic (RFC 6749 §2.3.1). */
  private async post(path: string, fields: Record<string, string>): Promise<{ ok: boolean; status: number; body: unknown }> {
    const credentials = `${encodeURIComponent(this.options.clientId)}:${encodeURIComponent(this.options.clientSecret)}`;
    let response: Response;
    try {
      response = await fetch(`${this.options.issuer}${path}`, {
        method: "POST",
        headers: {
          accept: "application/json",
          authorization: `Basic ${Buffer.from(credentials, "utf8").toString("base64")}`,
          "content-type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams(fields).toString(),
        signal: AbortSignal.timeout(MADTSUKI_TIMEOUT_MS),
      });
    } catch (error) {
      throw new MadtsukiUnavailableError(`${path} unreachable: ${error instanceof Error ? error.message : "unknown error"}`);
    }
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      body = undefined;
    }
    return { ok: response.ok, status: response.status, body };
  }
}

/** The OAuth `error` code in an answer, or "(no error code)". */
function oauthError(body: unknown): string {
  const parsed = errorAnswerSchema.safeParse(body);
  return parsed.success ? parsed.data.error : "(no error code)";
}
