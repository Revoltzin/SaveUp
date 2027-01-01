import prisma from "../lib/prisma";
import AppError from "../errors/AppError";
import { getSavingsGoalById } from "./savingsGoal.service";

interface CreateContributionInput {
    userId: string;
    goalId: string;
    amount: number;
}

export async function createContribution({ userId, goalId, amount }: CreateContributionInput) {
    await getSavingsGoalById(goalId, userId);

    return prisma.contribution.create({
        data: { goalId, amount },
    });
}

export async function listContributionsByGoal(goalId: string, userId: string) {
    await getSavingsGoalById(goalId, userId);

    return prisma.contribution.findMany({
        where: { goalId },
        orderBy: { createdAt: "desc" },
    });
}

export async function deleteContribution(id: string, goalId: string, userId: string) {
    // O filtro pela meta e pela dona impede apagar aportes de outra meta ou de outra pessoa.
    const { count } = await prisma.contribution.deleteMany({
        where: { id, goalId, goal: { userId } },
    });

    if (count === 0) throw new AppError(404, "Contribution not found");
}

export async function getGoalCurrentAmount(goalId: string, userId: string) {
    await getSavingsGoalById(goalId, userId);

    return prisma.contribution.aggregate({
        where: { goalId },
        _sum: { amount: true },
    });
}
