import type { ErrorRequestHandler } from "express";
import createHttpError from "http-errors";

export const globalErrorHandler: ErrorRequestHandler = (
  err: unknown,
  _,
  res,
  next,
) => {
  if (res.headersSent) return next(err);

  let statusCode = 500;
  let message = "Internal Server Error";

  console.error(err);

  if (createHttpError.isHttpError(err)) {
    statusCode = err.status;
    message = err.expose ? err.message : "Internal Server Error";
  }

  return res.status(statusCode).json({ message });
};
