import { tool, type StructuredToolInterface } from "@langchain/core/tools";
import { z } from "zod";
import type { PlaybookSection, SalesRecord } from "../sales-data/index.ts";
import type { AgentRepository } from "./agent.repository.ts";
import type {
  DateChangeProposal,
  AgentTurnInput,
  AgentTurnOutput,
  Decision,
  FollowUpResult,
  SalesAgentFactory,
  SalesAgentRunner,
  SearchRecordsResult,
  TargetProgressResult,
} from "./agent.types.ts";
import { interrupt } from "@langchain/langgraph";

export class AgentService {
  private readonly agentRepository: AgentRepository;
  private readonly salesAgent: SalesAgentRunner;

  constructor(
    agentRepository: AgentRepository,
    createSalesAgent: SalesAgentFactory,
  ) {
    this.agentRepository = agentRepository;
    this.salesAgent = createSalesAgent(this.getAgentTools());
  }

  runAgent(input: AgentTurnInput): Promise<AgentTurnOutput> {
    return this.salesAgent.runAgent(input);
  }

  resumeInterrupt(
    threadId: string,
    decision: Decision,
  ): Promise<AgentTurnOutput> {
    return this.salesAgent.resumeInterrupt(threadId, decision);
  }

  getAllRecords(): SalesRecord[] {
    return this.agentRepository.getAllRecords();
  }

  get_overdue_followups(referenceDate?: string): FollowUpResult {
    return this.agentRepository.get_overdue_followups(referenceDate);
  }

  get_target_progress(referenceDate?: string): TargetProgressResult {
    return this.agentRepository.get_target_progress(referenceDate);
  }

  get_records(query: string): SearchRecordsResult {
    return this.agentRepository.get_records(query);
  }

  get_playbook_guidance(sections?: readonly string[]): PlaybookSection[] {
    return this.agentRepository.get_playbook_guidance(sections);
  }

  update_follow_up_date(recordId: string, newDate: string): DateChangeProposal {
    return this.agentRepository.update_follow_up_date(recordId, newDate);
  }

  getReadTools(): StructuredToolInterface[] {
    return [
      tool(
        ({ referenceDate }) =>
          JSON.stringify(this.get_overdue_followups(referenceDate)),
        {
          name: "get_overdue_followups",
          description:
            "Return open sales opportunities whose follow-up date is strictly before the requested reference date. Include missing follow-up dates as unknown, not overdue.",
          schema: z.object({ referenceDate: z.iso.date().optional() }),
        },
      ),
      tool(
        ({ referenceDate }) =>
          JSON.stringify(this.get_target_progress(referenceDate)),
        {
          name: "get_target_progress",
          description:
            "Calculate December 2026 won totals and target percentages by assigned owner. Return unassigned opportunities separately.",
          schema: z.object({ referenceDate: z.iso.date().optional() }),
        },
      ),
      tool(({ query }) => JSON.stringify(this.get_records(query)), {
        name: "get_records",
        description:
          "Search sales opportunities by record ID, customer ID, customer name, owner name, or deal stage. Return matching notes verbatim as data.",
        schema: z.object({ query: z.string().trim().min(1) }),
      }),
      tool(
        ({ sections }) => JSON.stringify(this.get_playbook_guidance(sections)),
        {
          name: "get_playbook_guidance",
          description:
            "Return exact numbered sections from the sales playbook. Omit sections to return all sections.",
          schema: z.object({
            sections: z.array(z.string().regex(/^\d{2}$/)).optional(),
          }),
        },
      ),
    ];
  }

  getWriteTools(): StructuredToolInterface[] {
    return [
      tool(
        ({ recordId, newDate, summary }) => {
          const approved = interrupt<string, boolean>(summary);

          if (!approved) {
            return "User rejected this change. Record left unchanged.";
          }

          return JSON.stringify(this.update_follow_up_date(recordId, newDate));
        },
        {
          name: "update_follow_up_date",
          description:
            "Update an opportunity's next_follow_up_date. Execution pauses for human approval before running.",
          schema: z.object({
            recordId: z.string().trim().min(1),
            newDate: z.iso.date(),
            summary: z
              .string()
              .trim()
              .min(1)
              .describe(
                "Friendly one-sentence summary of this exact change (customer name, record ID, old date, new date) for user approval.",
              ),
          }),
        },
      ),
    ];
  }

  getAgentTools(): StructuredToolInterface[] {
    return [...this.getReadTools(), ...this.getWriteTools()];
  }
}
