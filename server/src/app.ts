import express, { type Router } from "express";
import { globalErrorHandler } from "./middleware/global-error-handler.ts";
import { notFoundHandler } from "./middleware/not-found-handler.ts";

export function createApp(chatRouter: Router) {
  const app = express();

  app.disable("x-powered-by");
  app.use(express.json({ limit: "1mb" }));
  app.use("/api/chat", chatRouter);
  app.get("/health", (_request, response) => {
    response.status(200).json({ status: "ok" });
  });
  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}
