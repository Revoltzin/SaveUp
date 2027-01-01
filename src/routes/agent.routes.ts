import { Router } from "express";
import { chat } from "../controllers/agent.controller";
import { authJwt } from "../middlewares/authMiddleware";
import rateLimiterAgent from "../middlewares/rateLimiterAgent";

const agentRoutes = Router();

/**
 * @openapi
 * /agent/chat:
 *   post:
 *     tags: [Agent]
 *     summary: Conversa com o assistente financeiro de IA
 *     description: >
 *       O servidor não guarda a conversa. Para continuar um assunto, reenvie as
 *       mensagens anteriores em `history`, começando por uma mensagem `user`.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [message]
 *             properties:
 *               message:
 *                 type: string
 *                 maxLength: 4000
 *                 example: Onde estou gastando mais este mês?
 *               history:
 *                 type: array
 *                 maxItems: 40
 *                 items:
 *                   type: object
 *                   required: [role, content]
 *                   properties:
 *                     role:
 *                       type: string
 *                       enum: [user, assistant]
 *                     content:
 *                       type: string
 *     responses:
 *       200:
 *         description: Resposta do assistente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 reply:
 *                   type: string
 *                 toolsUsed:
 *                   type: array
 *                   items:
 *                     type: string
 *                   description: Ferramentas MCP que o agente chamou, em ordem
 *       400:
 *         description: Erro de validação
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationError'
 *       401:
 *         description: Não autenticado
 *       429:
 *         description: Limite de mensagens atingido
 *       502:
 *         description: O serviço de IA falhou
 *       503:
 *         description: O serviço de IA não está configurado ou está sobrecarregado
 */
agentRoutes.post("/chat", authJwt, rateLimiterAgent, chat);

export default agentRoutes;
