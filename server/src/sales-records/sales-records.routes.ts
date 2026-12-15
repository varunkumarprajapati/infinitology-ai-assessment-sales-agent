import { Router } from "express";
import type { Response } from "express";
import type { AgentService } from "../agent/agent.service.ts";
import type { SalesRecord } from "../sales-data/index.ts";

export function createSalesRecordsRouter(agentService: AgentService): Router {
  const router = Router();

  router.get("/", (_request, response: Response<{ records: SalesRecord[] }>) => {
    response.status(200).json({ records: agentService.getAllRecords() });
  });

  return router;
}
