import { AgentRepository } from './agent/agent.repository.ts';
import { AgentService } from './agent/agent.service.ts';
import { SalesAgent } from './agent/agent.ts';
import { loadStartupSalesData } from './sales-data/index.ts';
import { ChatController } from './chat/chat.controller.ts';
import { createChatRouter } from './chat/chat.routes.ts';
import { ChatService } from './chat/chat.service.ts';
import { createSalesRecordsRouter } from './sales-records/sales-records.routes.ts';

export async function createContainer() {
  const salesData = await loadStartupSalesData();
  const agentRepository = new AgentRepository(
    salesData.records,
    salesData.playbookSections,
  );
  const agentService = new AgentService(
    agentRepository,
    (tools) => new SalesAgent(tools),
  );
  const chatService = new ChatService(agentService);
  const chatController = new ChatController(chatService);

  return {
    chatRouter: createChatRouter(chatController),
    salesRecordsRouter: createSalesRecordsRouter(agentService),
  };
}
