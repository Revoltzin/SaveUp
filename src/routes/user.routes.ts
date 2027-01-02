import { Router } from "express";
import { me, updateMe } from "../controllers/user.controller";
import { authJwt } from "../middlewares/authMiddleware";

const userRoutes = Router();

/**
 * @openapi
 * /me:
 *   get:
 *     tags: [User]
 *     summary: Retorna os dados do usuário autenticado
 *     responses:
 *       200:
 *         description: Dados do usuário
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 *       401:
 *         description: Não autenticado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
userRoutes.get("/me", authJwt, me);

/**
 * @openapi
 * /me:
 *   patch:
 *     tags: [User]
 *     summary: Atualiza o nome e o resumo semanal por e-mail
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *               weeklySummary:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Dados do usuário
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 */
userRoutes.patch("/me", authJwt, updateMe);

export default userRoutes;