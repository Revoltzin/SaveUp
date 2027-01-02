import { Router } from "express";
import { list, remove, set } from "../controllers/budget.controller";
import { authJwt } from "../middlewares/authMiddleware";

const budgetRoutes = Router();

/**
 * @openapi
 * /budgets:
 *   get:
 *     tags: [Budget]
 *     summary: Lista os limites mensais do usuário
 *     responses:
 *       200:
 *         description: Limites por categoria
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Budget'
 *       401:
 *         description: Não autenticado
 */
budgetRoutes.get("/", authJwt, list);

/**
 * @openapi
 * /budgets/{categoryId}:
 *   put:
 *     tags: [Budget]
 *     summary: Define ou substitui o limite mensal de uma categoria de despesa
 *     parameters:
 *       - in: path
 *         name: categoryId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [amount]
 *             properties:
 *               amount: { type: number, example: 800 }
 *     responses:
 *       200:
 *         description: Limite salvo
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Budget'
 *       400:
 *         description: Valor inválido ou categoria de receita
 *       401:
 *         description: Não autenticado
 *       404:
 *         description: Categoria não encontrada ou não pertence ao usuário
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
budgetRoutes.put("/:categoryId", authJwt, set);

/**
 * @openapi
 * /budgets/{categoryId}:
 *   delete:
 *     tags: [Budget]
 *     summary: Remove o limite mensal de uma categoria
 *     parameters:
 *       - in: path
 *         name: categoryId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       204:
 *         description: A categoria está sem limite
 *       401:
 *         description: Não autenticado
 *       404:
 *         description: Categoria não encontrada ou não pertence ao usuário
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
budgetRoutes.delete("/:categoryId", authJwt, remove);

export default budgetRoutes;
