import type { FastifyInstance } from "fastify";
import { LevelTimeError } from "../domain/levelTime.js";
import { errorBody, errorCodeForStatus, HttpError } from "./errors.js";

/**
 * Every error answers with its real status and an `errorResponseSchema` body. The Unity-era
 * handler answered Fastify's own client errors (a body over the limit, an unsupported content
 * type) with 500 and every error with an empty body.
 */
export function registerErrorHandlers(app: FastifyInstance): void {
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof HttpError) {
      return reply.code(error.statusCode).headers(error.headers).send(errorBody(error.code, error.message));
    }
    if (error instanceof LevelTimeError) {
      return reply.code(400).send(errorBody("bad_request", error.message));
    }
    const clientStatus = clientErrorStatus(error);
    if (clientStatus !== undefined && error instanceof Error) {
      return reply.code(clientStatus).send(errorBody(errorCodeForStatus(clientStatus), error.message));
    }
    request.log.error({ err: error }, "unhandled error");
    return reply.code(500).send(errorBody("internal", "Something went wrong on the server."));
  });

  app.setNotFoundHandler((request, reply) => {
    const path = request.url.split("?", 1)[0] ?? "";
    return reply.code(404).send(errorBody("not_found", `No route for ${request.method} ${path}.`));
  });
}

/**
 * The 4xx status Fastify put on one of its own errors (FST_ERR_CTP_BODY_TOO_LARGE is 413,
 * FST_ERR_CTP_INVALID_MEDIA_TYPE 415, malformed JSON 400). Only Fastify sets `statusCode` on
 * errors here; anything else is a bug.
 */
function clientErrorStatus(error: unknown): number | undefined {
  if (!(error instanceof Error) || !("statusCode" in error)) {
    return undefined;
  }
  const status = error.statusCode;
  return typeof status === "number" && status >= 400 && status < 500 ? status : undefined;
}
