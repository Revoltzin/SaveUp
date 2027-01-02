import prisma from "../lib/prisma";
import AppError from "../errors/AppError";
import { GoalStatus } from "../generated/prisma/client";
import { toIsoDate, todayIn } from "../utils/date";

interface CreateSavingsGoalInput {
    userId: string;
    name: string;
    targetAmount: number;
    deadline?: Date | undefined;
    /** Fuso de quem cria a meta: o prazo precisa ser depois de hoje. */
    timeZone: string;
}

interface UpdateSavingsGoalInput {
    name?: string | undefined;
    targetAmount?: number | undefined;
    deadline?: Date | null | undefined;
    status?: GoalStatus | undefined;
}

function assertFutureDeadline(deadline: Date, timeZone: string) {
    if (toIsoDate(deadline) <= todayIn(timeZone)) {
        throw new AppError(400, "Deadline must be tomorrow or later");
    }
}

export async function createSavingsGoal({
    userId,
    name,
    targetAmount,
    deadline,
    timeZone,
}: CreateSavingsGoalInput) {
    if (deadline) assertFutureDeadline(deadline, timeZone);

    return prisma.savingsGoal.create({
        data: { userId, name, targetAmount, deadline: deadline ?? null },
    });
}

export async function listSavingsGoalsByUser(userId: string) {
    return prisma.savingsGoal.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
    });
}

export async function getSavingsGoalById(id: string, userId: string) {
    const goal = await prisma.savingsGoal.findFirst({
        where: { id, userId },
    });

    if (!goal) throw new AppError(404, "Savings goal not found");

    return goal;
}

export async function updateSavingsGoal(
    id: string,
    userId: string,
    data: UpdateSavingsGoalInput,
    timeZone: string,
) {
    const goal = await getSavingsGoalById(id, userId);

    // Um prazo que já venceu pode ser reenviado sem mudança ao editar o resto da meta.
    const isSameDeadline =
        data.deadline && goal.deadline && toIsoDate(data.deadline) === toIsoDate(goal.deadline);
    if (data.deadline && !isSameDeadline) assertFutureDeadline(data.deadline, timeZone);

    return prisma.savingsGoal.update({
        where: { id },
        data: {
            ...(data.name !== undefined && { name: data.name }),
            ...(data.targetAmount !== undefined && { targetAmount: data.targetAmount }),
            ...(data.deadline !== undefined && { deadline: data.deadline }),
            ...(data.status !== undefined && { status: data.status }),
        },
    });
}

export async function deleteSavingsGoal(id: string, userId: string) {
    await getSavingsGoalById(id, userId);

    // Os aportes pertencem à meta: saem juntos, ou nada é apagado.
    await prisma.$transaction([
        prisma.contribution.deleteMany({ where: { goalId: id } }),
        prisma.savingsGoal.delete({ where: { id } }),
    ]);
}
