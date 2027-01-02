import { Router } from "express";
import { deleteMe, me, updateMe } from "../controllers/user.controller";
import { authJwt } from "../middlewares/authMiddleware";
import rateLimiterAuth from "../middlewares/rateLimiterAuth";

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

/**
 * @openapi
 * /me/delete:
 *   post:
 *     tags: [User]
 *     summary: Exclui a conta e todos os dados dela, sem volta
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               password:
 *                 type: string
 *                 description: Obrigatória em contas com senha
 *               email:
 *                 type: string
 *                 description: Obrigatório em contas só do Google
 *     responses:
 *       204:
 *         description: Conta excluída
 *       403:
 *         description: Senha ou e-mail não confere; nada foi excluído
 */
// Com limite de tentativas: uma sessão roubada não deve servir para adivinhar a senha.
userRoutes.post("/me/delete", rateLimiterAuth, authJwt, deleteMe);

export default userRoutes;