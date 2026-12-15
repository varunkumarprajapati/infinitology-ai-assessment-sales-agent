import type { RequestHandler } from "express";
import createHttpError from "http-errors";
import type { ParamsDictionary } from "express-serve-static-core";
import type { ParsedQs } from "qs";
import { z } from "zod";
import type { ValidatedLocals } from "./validate-body.types.ts";

export const validateBody =
  <Schema extends z.ZodType>(
    schema: Schema,
  ): RequestHandler<
    ParamsDictionary,
    unknown,
    unknown,
    ParsedQs,
    ValidatedLocals<z.output<Schema>>
  > =>
  (request, response, next) => {
    const body: unknown = request.body;

    if (body === undefined || body === null) {
      next(createHttpError(400, "Request body is required"));
      return;
    }

    if (typeof body !== "object" || Array.isArray(body)) {
      next(createHttpError(400, "Request body must be a JSON object"));
      return;
    }

    if (Object.keys(body).length === 0) {
      next(createHttpError(400, "Request body cannot be empty"));
      return;
    }

    const result = schema.safeParse(body);

    if (!result.success) {
      next(
        createHttpError(
          400,
          result.error.issues[0]?.message ?? "Invalid request",
        ),
      );
      return;
    }

    response.locals.validatedBody = result.data;
    next();
  };
