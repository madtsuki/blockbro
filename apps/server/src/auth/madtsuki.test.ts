import { describe, expect, it } from "vitest";
import { createTestIssuer, type TestIssuer } from "../test/madtsuki.js";
import { listen } from "../test/listen.js";
import { MadtsukiTokenError, MadtsukiVerifier } from "./madtsuki.js";

describe("MadtsukiVerifier", () => {
  it("reads the user id and name from a valid access token", async () => {
    const issuer = await createTestIssuer();
    const verifier = new MadtsukiVerifier(issuer.options);
    await expect(verifier.verify(await issuer.accessToken({ sub: "u42", name: "Ada" }))).resolves.toEqual({ userId: "u42", name: "Ada" });
  });

  it("refuses the wrong audience, issuer, typ, client, an expired token and another key", async () => {
    const issuer = await createTestIssuer();
    const other = await createTestIssuer();
    const verifier = new MadtsukiVerifier(issuer.options);
    const bad = [
      await issuer.accessToken({ audience: "https://kensai.madtsuki.com" }),
      await issuer.accessToken({ issuer: "https://evil.test/api/auth" }),
      await issuer.accessToken({ typ: "JWT" }),
      await issuer.accessToken({ azp: "someone-else" }),
      await issuer.accessToken({ expiresIn: -120 }),
      await other.accessToken(),
      "not.a.jwt",
    ];
    for (const token of bad) {
      await expect(verifier.verify(token), token).rejects.toBeInstanceOf(MadtsukiTokenError);
    }
  });

  it("accepts any client when none are configured", async () => {
    const issuer = await createTestIssuer();
    const verifier = new MadtsukiVerifier({ ...issuer.options, clientIds: [] });
    await expect(verifier.verify(await issuer.accessToken({ azp: "another-game" }))).resolves.toMatchObject({ userId: "user-1" });
  });

  it("fetches the keys from the JWKS URL, and fails otherwise when it cannot be reached", async () => {
    const issuer = await createTestIssuer();
    let fetches = 0;
    const server = await listen((request, response) => {
      fetches += 1;
      response.statusCode = request.url === "/jwks" ? 200 : 404;
      response.setHeader("content-type", "application/json");
      response.end(JSON.stringify(issuer.jwks));
    });
    try {
      const verifier = new MadtsukiVerifier(remoteOptions(issuer, `${server.url}/jwks`));
      await expect(verifier.verify(await issuer.accessToken())).resolves.toMatchObject({ userId: "user-1" });
      await verifier.verify(await issuer.accessToken());
      expect(fetches).toBe(1);
    } finally {
      await server.close();
    }
    const unreachable = new MadtsukiVerifier(remoteOptions(issuer, "http://127.0.0.1:9/jwks"));
    const failure = await unreachable.verify(await issuer.accessToken()).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(Error);
    expect(failure).not.toBeInstanceOf(MadtsukiTokenError);
  });
});

/** The issuer's options without its local keys, so the verifier fetches them from `jwksUrl`. */
function remoteOptions(issuer: TestIssuer, jwksUrl: string) {
  const { issuer: iss, audience, clientIds } = issuer.options;
  return { issuer: iss, audience, clientIds, jwksUrl };
}
