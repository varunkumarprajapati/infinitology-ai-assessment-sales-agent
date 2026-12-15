import type { StructuredToolInterface } from "@langchain/core/tools";
import type { SalesRecord } from "../sales-data/index.ts";

export interface AgentTurnInput {
  threadId: string;
  message: string;
}

export interface AgentTurnOutput {
  threadId: string;
  message: string;
  data?: Record<string, unknown>;
}

export interface NoteConflict {
  recordId: string;
  dealStage: string;
  note: string;
  reason: string;
}

export interface CalculationOmission {
  recordId: string | null;
  ownerId: string | null;
  field: string;
  reason: string;
}

export interface FollowUpResult {
  referenceDate: string;
  overdueFollowUps: SalesRecord[];
  unknownFollowUps: Array<{
    record: SalesRecord;
    reason: string;
  }>;
  noteConflicts: NoteConflict[];
}

export interface TargetProgressResult {
  referenceDate: string;
  targetMonth: "2026-12";
  assignedOwners: Array<{
    ownerId: string;
    ownerName: string;
    team: string;
    monthlyTargetInr: number;
    wonAmountInr: number;
    progressPercent: number;
  }>;
  unattributed: Array<{
    record: SalesRecord;
    reason: string;
  }>;
  omissions: CalculationOmission[];
  noteConflicts: NoteConflict[];
}

export interface SearchRecordsResult {
  records: SalesRecord[];
  noteConflicts: NoteConflict[];
}

export interface DateChangeProposal {
  proposalId: string;
  recordId: string;
  oldDate: string | null;
  newDate: string;
  status: "pending" | "approved";
}

export interface Decision {
  decisionId: string;
  approved: boolean;
}

export interface SalesAgentRunner {
  runAgent(input: AgentTurnInput): Promise<AgentTurnOutput>;
  resumeInterrupt(
    threadId: string,
    decision: Decision,
  ): Promise<AgentTurnOutput>;
}

export type SalesAgentFactory = (
  tools: StructuredToolInterface[],
) => SalesAgentRunner;
