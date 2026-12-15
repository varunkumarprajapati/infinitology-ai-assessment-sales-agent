import type { Request, Response } from 'express';
import type { ValidatedLocals } from '../middleware/validate-body.types.ts';
import type {
  ChatApprovalRequest,
  ChatRequest,
  ChatResponse,
} from './chat.types.ts';
import type { ChatService } from './chat.service.ts';

export class ChatController {
  private readonly chatService: ChatService;

  constructor(chatService: ChatService) {
    this.chatService = chatService;
  }

  sendMessage = async (
    _request: Request,
    response: Response<ChatResponse, ValidatedLocals<ChatRequest>>,
  ): Promise<void> => {
    const result = await this.chatService.sendMessage(
      response.locals.validatedBody,
    );
    response.status(200).json(result);
  };

  approveDecision = async (
    _request: Request,
    response: Response<ChatResponse, ValidatedLocals<ChatApprovalRequest>>,
  ): Promise<void> => {
    const result = await this.chatService.approveDecision(
      response.locals.validatedBody,
    );
    response.status(200).json(result);
  };
}
