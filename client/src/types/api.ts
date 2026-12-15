export type DealStage =
  | "New"
  | "Contacted"
  | "Qualified"
  | "Proposal Sent"
  | "Negotiation"
  | "Won"
  | "Lost";

export interface SalesRecord {
  record_id: string;
  customer_id: string | null;
  customer_name: string | null;
  city: string | null;
  owner_id: string | null;
  owner_name: string | null;
  team: string | null;
  deal_stage: DealStage;
  deal_value_inr: number | null;
  created_date: string | null;
  last_interaction_date: string | null;
  next_follow_up_date: string | null;
  monthly_target_inr: number | null;
  target_month: string | null;
  notes: string | null;
}

export interface Decision {
  decisionId: string;
  message: string;
}

export interface ChatResponse {
  threadId: string;
  message: string;
  data?: {
    decisions?: Decision[] | undefined;
  } | undefined;
}

export interface ChatTurnRequest {
  threadId: string;
  message: string;
}

export interface ChatApprovalRequest {
  threadId: string;
  decisionId: string;
  approved: boolean;
}
