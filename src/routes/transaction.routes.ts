import { Router } from "express";
import { create, list, getById, update, remove } from "../controllers/transaction.controller";
import { authJwt } from "../middlewares/authMiddleware";

const transactionRoutes = Router();

/**
 * @openapi
 * /transactions:
 *   post:
 *     tags: [Transaction]
 *     summary: Registra uma transação
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [categoryId, amount, type, date]
 *             properties:
 *               categoryId:
 *                 type: string
 *                 format: uuid
 *               amount:
 *                 type: number
 *                 exclusiveMinimum: 0
 *               type:
 *                 type: string
 *                 enum: [INCOME, EXPENSE]
 *               description:
 *                 type: string
 *               date:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       201:
 *         description: Transação registrada
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Transaction'
 *       400:
 *         description: Erro de validação
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationError'
 *       401:
 *         description: Não autenticado
 *       404:
 *         description: Categoria não encontrada ou não pertence ao usuário
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
transactionRoutes.post("/", authJwt, create);

/**
 * @openapi
 * /transactions:
 *   get:
 *     tags: [Transaction]
 *     summary: Lista as transações do usuário autenticado
 *     parameters:
 *       - in: query
 *         name: month
 *         description: Só as transações deste mês (AAAA-MM). Sem ele, lista todas.
 *         schema: { type: string, example: 2027-01 }
 *     responses:
 *       200:
 *         description: Lista de transações, da mais recente para a mais antiga
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Transaction'
 *       401:
 *         description: Não autenticado
 */
transactionRoutes.get("/", authJwt, list);

/**
 * @openapi
 * /transactions/{id}:
 *   get:
 *     tags: [Transaction]
 *     summary: Busca uma transação por id
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Transação encontrada
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Transaction'
 *       401:
 *         description: Não autenticado
 *       404:
 *         description: Transação (ou categoria informada) não encontrada ou não pertence ao usuário
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
transactionRoutes.get("/:id", authJwt, getById);

/**
 * @openapi
 * /transactions/{id}:
 *   patch:
 *     tags: [Transaction]
 *     summary: Atualiza parcialmente uma transação
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               categoryId:
 *                 type: string
 *                 format: uuid
 *               amount:
 *                 type: number
 *                 exclusiveMinimum: 0
 *               type:
 *                 type: string
 *                 enum: [INCOME, EXPENSE]
 *               description:
 *                 type: string
 *                 nullable: true
 *                 description: Envie null para remover a descrição
 *               date:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       200:
 *         description: Transação atualizada
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Transaction'
 *       400:
 *         description: Erro de validação
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationError'
 *       401:
 *         description: Não autenticado
 *       404:
 *         description: Transação (ou categoria informada) não encontrada ou não pertence ao usuário
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
transactionRoutes.patch("/:id", authJwt, update);

/**
 * @openapi
 * /transactions/{id}:
 *   delete:
 *     tags: [Transaction]
 *     summary: Remove uma transação
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       204:
 *         description: Transação removida
 *       401:
 *         description: Não autenticado
 *       404:
 *         description: Transação (ou categoria informada) não encontrada ou não pertence ao usuário
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
transactionRoutes.delete("/:id", authJwt, remove);

export default transactionRoutes;
