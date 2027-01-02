import prisma from "../lib/prisma";
import AppError from "../errors/AppError";
import { getCategoryById } from "./category.service";

// A API só expõe limites mensais; os outros períodos existem apenas no schema.
const period = "MONTHLY";

export async function listBudgetsByUser(userId: string) {
    return prisma.budget.findMany({
        where: { userId, period },
        orderBy: { createdAt: "asc" },
    });
}

/** Cria ou substitui o limite mensal da categoria. */
export async function setBudget(categoryId: string, userId: string, amount: number) {
    const category = await getCategoryById(categoryId, userId);
    if (category.type !== "EXPENSE") {
        throw new AppError(400, "Budgets are only available for expense categories");
    }

    return prisma.budget.upsert({
        where: { categoryId_period: { categoryId, period } },
        create: { userId, categoryId, amount, period },
        update: { amount },
    });
}

/** Não falha se a categoria já estiver sem limite. */
export async function removeBudget(categoryId: string, userId: string) {
    await getCategoryById(categoryId, userId);

    await prisma.budget.deleteMany({ where: { categoryId, userId, period } });
}
