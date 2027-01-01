import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import AppError from "../errors/AppError";
import {
    createCategory,
    getCategoryById,
    listCategoriesByUser,
} from "../services/category.service";
import { createContribution } from "../services/contribution.service";
import {
    getFinancialSummary,
    getGoalsProgress,
    searchTransactions,
    simulateSavings,
} from "../services/insight.service";
import { createSavingsGoal } from "../services/savingsGoal.service";
import { createTransaction } from "../services/transaction.service";
import { startOfDay, todayInBrazil } from "../utils/date";

// Limites das colunas Decimal(10, 2) e Decimal(12, 2) do schema.
const MAX_GOAL_AMOUNT = 99_999_999.99;
const MAX_TRANSACTION_AMOUNT = 9_999_999_999.99;

const isoDate = z.iso.date().describe("Data no formato AAAA-MM-DD");
const period = {
    from: isoDate.optional().describe("Início do período, inclusivo (AAAA-MM-DD)"),
    to: isoDate.optional().describe("Fim do período, inclusivo (AAAA-MM-DD)"),
};
const transactionType = z
    .enum(["INCOME", "EXPENSE"])
    .describe("INCOME = receita, EXPENSE = despesa");

const READ = { readOnlyHint: true, openWorldHint: false };
const WRITE = {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
};

async function respond(run: () => unknown) {
    try {
        return { content: [{ type: "text" as const, text: JSON.stringify(await run()) }] };
    } catch (error) {
        // Só mensagens de AppError são seguras para sair da API.
        if (!(error instanceof AppError)) console.error(error);
        const text = error instanceof AppError ? error.message : "Internal error";
        return { content: [{ type: "text" as const, text }], isError: true };
    }
}

/**
 * Cria um servidor MCP amarrado a um único usuário. O `userId` vem sempre do JWT
 * já validado e nunca é parâmetro de ferramenta, então o modelo não tem como
 * pedir dados de outra pessoa. Não há ferramentas de edição nem de exclusão.
 */
export function createMcpServer(userId: string) {
    const server = new McpServer({ name: "saveup", version: "1.0.0" });

    server.registerTool(
        "get_financial_summary",
        {
            title: "Resumo financeiro",
            description:
                "Soma receitas, despesas, saldo e taxa de poupança de um período, com o total por categoria. Use para saber quanto a pessoa ganha, quanto gasta e onde gasta mais.",
            inputSchema: z.object(period),
            annotations: READ,
        },
        (input) => respond(() => getFinancialSummary(userId, input)),
    );

    server.registerTool(
        "list_transactions",
        {
            title: "Listar transações",
            description:
                "Lista transações individuais, da mais recente para a mais antiga. Para totais use get_financial_summary, porque esta lista é limitada por `limit`.",
            inputSchema: z.object({
                ...period,
                type: transactionType.optional(),
                categoryId: z.string().optional(),
                limit: z.number().int().min(1).max(100).default(30),
            }),
            annotations: READ,
        },
        (input) => respond(() => searchTransactions({ userId, ...input })),
    );

    server.registerTool(
        "list_categories",
        {
            title: "Listar categorias",
            description: "Lista as categorias de receita e despesa da pessoa, com seus ids.",
            inputSchema: z.object({}),
            annotations: READ,
        },
        () =>
            respond(async () =>
                (await listCategoriesByUser(userId)).map(({ id, name, type }) => ({
                    id,
                    name,
                    type,
                })),
            ),
    );

    server.registerTool(
        "list_goals",
        {
            title: "Listar metas",
            description:
                "Lista as metas de economia com valor-alvo, valor guardado, quanto falta, progresso e prazo.",
            inputSchema: z.object({}),
            annotations: READ,
        },
        () => respond(() => getGoalsProgress(userId)),
    );

    server.registerTool(
        "simulate_savings",
        {
            title: "Simular economia",
            description:
                "Calcula em quanto tempo um aporte mensal atinge um valor (informe monthlyAmount) e quanto guardar por mês para atingi-lo até uma data (informe deadline). Não grava nada.",
            inputSchema: z
                .object({
                    targetAmount: z.number().min(0.01).max(MAX_GOAL_AMOUNT),
                    currentAmount: z
                        .number()
                        .min(0)
                        .max(MAX_GOAL_AMOUNT)
                        .default(0)
                        .describe("Quanto já está guardado"),
                    monthlyAmount: z.number().min(0.01).max(MAX_GOAL_AMOUNT).optional(),
                    deadline: isoDate.optional(),
                    annualRatePercent: z
                        .number()
                        .min(0)
                        .max(100)
                        .default(0)
                        .describe("Rendimento anual em %. Use 0 se a pessoa não informou uma taxa"),
                })
                .refine((v) => v.monthlyAmount !== undefined || v.deadline !== undefined, {
                    message: "Informe monthlyAmount ou deadline",
                }),
            annotations: READ,
        },
        (input) => respond(() => simulateSavings({ ...input, today: todayInBrazil() })),
    );

    server.registerTool(
        "create_category",
        {
            title: "Criar categoria",
            description:
                "Cria uma categoria. Confira antes em list_categories se já não existe uma equivalente.",
            inputSchema: z.object({ name: z.string().min(2), type: transactionType }),
            annotations: WRITE,
        },
        (input) => respond(() => createCategory({ userId, ...input })),
    );

    server.registerTool(
        "create_transaction",
        {
            title: "Registrar transação",
            description:
                "Registra uma receita ou despesa. O tipo é o da categoria escolhida; obtenha o id em list_categories.",
            inputSchema: z.object({
                categoryId: z.string(),
                amount: z.number().min(0.01).max(MAX_TRANSACTION_AMOUNT).describe("Valor em reais"),
                description: z.string().optional(),
                date: isoDate,
            }),
            annotations: WRITE,
        },
        ({ categoryId, amount, description, date }) =>
            respond(async () => {
                const { type } = await getCategoryById(categoryId, userId);
                return createTransaction({
                    userId,
                    categoryId,
                    amount,
                    type,
                    description,
                    date: startOfDay(date),
                });
            }),
    );

    server.registerTool(
        "create_goal",
        {
            title: "Criar meta",
            description: "Cria uma meta de economia com valor-alvo e prazo opcional.",
            inputSchema: z.object({
                name: z.string().min(2),
                targetAmount: z.number().min(0.01).max(MAX_GOAL_AMOUNT),
                deadline: isoDate.optional(),
            }),
            annotations: WRITE,
        },
        ({ name, targetAmount, deadline }) =>
            respond(() =>
                createSavingsGoal({
                    userId,
                    name,
                    targetAmount,
                    deadline: deadline === undefined ? undefined : startOfDay(deadline),
                }),
            ),
    );

    server.registerTool(
        "add_contribution",
        {
            title: "Registrar aporte",
            description:
                "Registra um aporte em uma meta existente; obtenha o id em list_goals. Apenas anota o valor, não movimenta dinheiro.",
            inputSchema: z.object({
                goalId: z.string(),
                amount: z.number().min(0.01).max(MAX_GOAL_AMOUNT).describe("Valor em reais"),
            }),
            annotations: WRITE,
        },
        (input) => respond(() => createContribution({ userId, ...input })),
    );

    return server;
}
