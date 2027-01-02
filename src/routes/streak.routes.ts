import { Router } from "express";
import { get } from "../controllers/streak.controller";
import { authJwt } from "../middlewares/authMiddleware";

const streakRoutes = Router();

/**
 * @openapi
 * /streak:
 *   get:
 *     tags: [Streak]
 *     summary: Meses seguidos em que o usuário guardou dinheiro
 *     parameters:
 *       - in: query
 *         name: timeZone
 *         description: Fuso que define em que mês cada aporte caiu
 *         schema: { type: string, default: America/Sao_Paulo }
 *     responses:
 *       200:
 *         description: Sequência atual, recorde e meses com aporte
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Streak'
 *       400:
 *         description: Fuso inválido
 *       401:
 *         description: Não autenticado
 */
streakRoutes.get("/", authJwt, get);

export default streakRoutes;
