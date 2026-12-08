import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { createTestApp, type TestApp } from "./test/testApp.js";

describe("request bodies", () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
    testApp.app.post("/echo", (request) => ({ body: z.object({}).loose().parse(request.body) }));
  });

  afterAll(async () => {
    await testApp.close();
  });

  it("reads an empty JSON body as an empty object", async () => {
    const response = await testApp.app.inject({ method: "POST", url: "/echo", headers: { "content-type": "application/json" }, body: "" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ body: {} });
  });

  it("refuses malformed JSON with 400", async () => {
    const response = await testApp.app.inject({ method: "POST", url: "/echo", headers: { "content-type": "application/json" }, body: "{oops" });
    expect(response.statusCode).toBe(400);
  });
});
