import { ENDPOINTS, type EndpointName } from "@blockbro/contracts";
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { z } from "zod";

/** What an endpoint's handler returns: its response body, or nothing for 204. */
export type ResponseOf<Name extends EndpointName> = (typeof ENDPOINTS)[Name] extends { readonly response: infer Schema extends z.ZodType }
  ? z.infer<Schema>
  : undefined;

/**
 * Registers a handler at the method and path `ENDPOINTS` gives the endpoint and answers with its
 * status, so the route table and the contracts cannot drift. The return type is the contract's
 * response.
 */
export function addRoute<Name extends EndpointName>(
  app: FastifyInstance,
  name: Name,
  handler: (request: FastifyRequest) => Promise<ResponseOf<Name>>,
): void {
  const endpoint = ENDPOINTS[name];
  app.route({
    method: endpoint.method,
    url: endpoint.path,
    handler: async (request, reply) => {
      const body = await handler(request);
      reply.code(endpoint.status);
      return body === undefined ? reply.send() : body;
    },
  });
}
