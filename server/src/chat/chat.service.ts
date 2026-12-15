import type { AgentService } from "../agent/agent.service.ts";
import type {
  ChatApprovalRequest,
  ChatRequest,
  ChatResponse,
} from "./chat.types.ts";

export class ChatService {
  private readonly agentService: AgentService;

  constructor(agentService: AgentService) {
    this.agentService = agentService;
  }

  async sendMessage(input: ChatRequest): Promise<ChatResponse> {
    return this.agentService.runAgent({
      threadId: input.threadId,
      message: input.message,
    });
  }

  approveDecision(input: ChatApprovalRequest): Promise<ChatResponse> {
    return this.agentService.resumeInterrupt(input.threadId, {
      decisionId: input.decisionId,
      approved: input.approved,
    });
  }
}
