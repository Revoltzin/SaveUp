import { Router } from "express";
import { cancelSummary } from "../controllers/user.controller";

const summaryRoutes = Router();

/**
 * @openapi
 * /summary/unsubscribe:
 *   post:
 *     tags: [User]
 *     summary: Cancela o resumo semanal pelo link do e-mail, sem precisar entrar
 *     security: []
 *     parameters:
 *       - in: query
 *         name: token
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: Resumo cancelado
 *       400:
 *         description: Link inválido
 */
summaryRoutes.post("/unsubscribe", cancelSummary);

export default summaryRoutes;
