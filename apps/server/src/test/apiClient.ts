import { ENDPOINTS, type EndpointName } from "@blockbro/contracts";
import type { FastifyInstance } from "fastify";
import { expect } from "vitest";
import type { z } from "zod";
import { testAddress } from "./api.js";

export interface CallOptions {
  readonly params?: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, string>>;
  readonly body?: unknown;
}

/**
 * A client that knows only the contracts and HTTP, as the Godot client will: each call names an
 * endpoint, gets its method and path from `ENDPOINTS`, expects its status and parses the answer
 * with its response schema. Signs in with the token from createPlayer.
 */
export class ApiClient {
  private readonly app: FastifyInstance;
  private readonly address = testAddress();
  private token: string | undefined;

  constructor(app: FastifyInstance) {
    this.app = app;
  }

  signIn(token: string): void {
    this.token = token;
  }

  /** A token whose player is gone answers 401 even where signing in is optional. */
  signOut(): void {
    this.token = undefined;
  }

  /** Calls an endpoint that answers with a body; `schema` must be the endpoint's response schema. */
  async call<Schema extends z.ZodType>(name: EndpointName, schema: Schema, options: CallOptions = {}): Promise<z.output<Schema>> {
    const endpoint = ENDPOINTS[name];
    const expected: z.ZodType | undefined = "response" in endpoint ? endpoint.response : undefined;
    expect(expected === schema, `${name} answers with that schema`).toBe(true);
    return schema.parse(await this.send(name, options));
  }

  /** Calls an endpoint that answers 204. */
  async callEmpty(name: EndpointName, options: CallOptions = {}): Promise<void> {
    expect(ENDPOINTS[name].status).toBe(204);
    await this.send(name, options);
  }

  private async send(name: EndpointName, options: CallOptions): Promise<unknown> {
    const endpoint = ENDPOINTS[name];
    const path = endpoint.path
      .split("/")
      .map((segment) => (segment.startsWith(":") ? encodeURIComponent(options.params?.[segment.slice(1)] ?? "") : segment))
      .join("/");
    const headers: Record<string, string> = {};
    if (this.token !== undefined) {
      headers.authorization = `Bearer ${this.token}`;
    }
    if (options.body !== undefined) {
      headers["content-type"] = "application/json";
    }
    const response = await this.app.inject({
      method: endpoint.method,
      url: path,
      headers,
      remoteAddress: this.address,
      ...(options.query === undefined ? {} : { query: { ...options.query } }),
      ...(options.body === undefined ? {} : { payload: JSON.stringify(options.body) }),
    });
    expect(response.statusCode, `${endpoint.method} ${path}: ${response.body}`).toBe(endpoint.status);
    return response.body === "" ? undefined : response.json();
  }
}
