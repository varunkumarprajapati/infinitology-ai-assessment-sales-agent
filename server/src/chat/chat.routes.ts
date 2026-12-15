import { Router } from 'express';
import { validateBody } from '../middleware/validate-body.ts';
import { ChatController } from './chat.controller.ts';
import { chatApprovalSchema, chatRequestSchema } from './chat.schemas.ts';

export function createChatRouter(controller: ChatController): Router {
  const router = Router();

  router.post('/', validateBody(chatRequestSchema), controller.sendMessage);
  router.post(
    '/approval',
    validateBody(chatApprovalSchema),
    controller.approveDecision,
  );
  return router;
}
