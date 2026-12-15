import { z } from "zod";
import type {
  ChatApprovalRequest,
  ChatResponse,
  ChatTurnRequest,
  DealStage,
  Decision,
  SalesRecord,
} from "../types/api";

const dealStages = [
  "New",
  "Contacted",
  "Qualified",
  "Proposal Sent",
  "Negotiation",
  "Won",
  "Lost",
] as const satisfies readonly DealStage[];

const chatTurnRequestSchema = z
  .object({
    threadId: z.string().trim().min(1),
    message: z.string().trim().min(1),
  })
  .strict();

const chatApprovalRequestSchema = z
  .object({
    threadId: z.string().trim().min(1),
    decisionId: z.string().trim().min(1),
    approved: z.boolean(),
  })
  .strict();

const decisionSchema: z.ZodType<Decision> = z
  .object({
    decisionId: z.string(),
    message: z.string(),
  })
  .strict();

const chatResponseSchema: z.ZodType<ChatResponse> = z
  .object({
    threadId: z.string(),
    message: z.string(),
    data: z
      .object({
        decisions: z.array(decisionSchema).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const salesRecordSchema: z.ZodType<SalesRecord> = z
  .object({
    record_id: z.string(),
    customer_id: z.string().nullable(),
    customer_name: z.string().nullable(),
    city: z.string().nullable(),
    owner_id: z.string().nullable(),
    owner_name: z.string().nullable(),
    team: z.string().nullable(),
    deal_stage: z.enum(dealStages),
    deal_value_inr: z
      .number()
      .int()
      .nonnegative()
      .max(Number.MAX_SAFE_INTEGER)
      .nullable(),
    created_date: z.iso.date().nullable(),
    last_interaction_date: z.iso.date().nullable(),
    next_follow_up_date: z.iso.date().nullable(),
    monthly_target_inr: z
      .number()
      .int()
      .nonnegative()
      .max(Number.MAX_SAFE_INTEGER)
      .nullable(),
    target_month: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
      .nullable(),
    notes: z.string().nullable(),
  })
  .strict();

const salesRecordsResponseSchema = z
  .object({
    records: z.array(salesRecordSchema),
  })
  .strict();

const errorResponseSchema = z
  .object({
    message: z.string(),
  })
  .strict();

const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const apiBaseUrl = (configuredBaseUrl || "http://localhost:8080").replace(
  /\/+$/,
  "",
);

async function requestJson<Response>(
  path: string,
  init: RequestInit,
  responseSchema: z.ZodType<Response>,
): Promise<Response> {
  const response = await fetch(`${apiBaseUrl}${path}`, init);
  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    payload = undefined;
  }

  if (!response.ok) {
    const parsedError = errorResponseSchema.safeParse(payload);
    throw new Error(
      parsedError.success
        ? parsedError.data.message
        : `Request failed with status ${response.status}`,
    );
  }

  const parsedResponse = responseSchema.safeParse(payload);
  if (!parsedResponse.success) {
    throw new Error(
      `The server returned an unexpected response: ${parsedResponse.error.issues[0]?.message ?? "invalid response"}`,
    );
  }

  return parsedResponse.data;
}

function postJson<Request>(
  request: Request,
  requestSchema: z.ZodType<Request>,
): RequestInit {
  const validatedRequest = requestSchema.parse(request);

  return {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(validatedRequest),
  };
}

export function sendChatTurn(input: ChatTurnRequest): Promise<ChatResponse> {
  return requestJson(
    "/api/chat",
    postJson(input, chatTurnRequestSchema),
    chatResponseSchema,
  );
}

export function submitChatApproval(
  input: ChatApprovalRequest,
): Promise<ChatResponse> {
  return requestJson(
    "/api/chat/approval",
    postJson(input, chatApprovalRequestSchema),
    chatResponseSchema,
  );
}

export async function fetchSalesRecords(): Promise<SalesRecord[]> {
  const response = await requestJson(
    "/api/sales-records",
    { method: "GET" },
    salesRecordsResponseSchema,
  );

  return response.records;
}
