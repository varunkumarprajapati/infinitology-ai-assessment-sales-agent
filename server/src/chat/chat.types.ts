import type { AgentTurnOutput } from "../agent/agent.types.ts";
import type {
  chatApprovalSchema,
  chatRequestSchema,
} from "./chat.schemas.ts";
import type { z } from "zod";

export type ChatRequest = z.output<typeof chatRequestSchema>;
export type ChatApprovalRequest = z.output<typeof chatApprovalSchema>;

export type ChatResponse = AgentTurnOutput;
