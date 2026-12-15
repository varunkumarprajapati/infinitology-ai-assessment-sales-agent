import type { RequestHandler } from 'express';
import createHttpError from 'http-errors';

export const notFoundHandler: RequestHandler = (request, _response, next) => {
  next(createHttpError(404, `Cannot ${request.method} ${request.originalUrl}`));
};
