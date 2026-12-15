import { z } from "zod";

export const chatRequestSchema = z
  .object({
    threadId: z
      .string({ error: "Field 'threadId' is required" })
      .trim()
      .min(1, { error: "Field 'threadId' is required" }),
    message: z
      .string({ error: "Field 'message' is required" })
      .trim()
      .min(1, { error: "Field 'message' is required" }),
  })
  .strict();

export const chatApprovalSchema = z
  .object({
    threadId: z
      .string({ error: "Field 'threadId' is required" })
      .trim()
      .min(1, { error: "Field 'threadId' is required" }),
    decisionId: z
      .string({ error: "Field 'decisionId' is required" })
      .trim()
      .min(1, { error: "Field 'decisionId' is required" }),
    approved: z.boolean({ error: "Field 'approved' is required" }),
  })
  .strict();
