import prisma from "../lib/prisma";
import { Prisma, TransactionType } from "../generated/prisma/client";
import { listSavingsGoalsByUser } from "./savingsGoal.service";
import { addMonths, monthsBetween, startOfDay, startOfNextDay, toIsoDate } from "../utils/date";

interface Period {
    from?: string | undefined;
    to?: string | undefined;
}

interface SearchTransactionsInput extends Period {
    userId: string;
    type?: TransactionType | undefined;
    categoryId?: string | undefined;
    limit: number;
}

interface SimulateSavingsInput {
    targetAmount: number;
    currentAmount: number;
    monthlyAmount?: number | undefined;
    deadline?: string | undefined;
    annualRatePercent: number;
    today: string;
}

const MAX_SIMULATED_MONTHS = 1200;

function dateFilter({ from, to }: Period) {
    return {
        ...(from !== undefined && { gte: startOfDay(from) }),
        ...(to !== undefined && { lt: startOfNextDay(to) }),
    };
}

function percent(part: Prisma.Decimal, whole: Prisma.Decimal) {
    return whole.isZero() ? null : part.div(whole).times(100).toFixed(1);
}

export async function getFinancialSummary(userId: string, period: Period) {
    const [groups, categories] = await Promise.all([
        prisma.transaction.groupBy({
            by: ["categoryId", "type"],
            where: { userId, date: dateFilter(period) },
            _sum: { amount: true },
            _count: true,
        }),
        prisma.category.findMany({ where: { userId }, select: { id: true, name: true } }),
    ]);

    const names = new Map(categories.map((category) => [category.id, category.name]));
    const totals = { INCOME: new Prisma.Decimal(0), EXPENSE: new Prisma.Decimal(0) };

    for (const group of groups) {
        totals[group.type] = totals[group.type].plus(group._sum.amount ?? 0);
    }

    const balance = totals.INCOME.minus(totals.EXPENSE);

    return {
        period: { from: period.from ?? null, to: period.to ?? null },
        totalIncome: totals.INCOME.toFixed(2),
        totalExpense: totals.EXPENSE.toFixed(2),
        balance: balance.toFixed(2),
        savingsRatePercent: percent(balance, totals.INCOME),
        byCategory: groups
            .map((group) => {
                const total = group._sum.amount ?? new Prisma.Decimal(0);
                return {
                    categoryId: group.categoryId,
                    category: names.get(group.categoryId) ?? null,
                    type: group.type,
                    total: total.toFixed(2),
                    percentOfType: percent(total, totals[group.type]),
                    transactions: group._count,
                };
            })
            .sort((a, b) => Number(b.total) - Number(a.total)),
    };
}

export async function searchTransactions(input: SearchTransactionsInput) {
    const where = {
        userId: input.userId,
        date: dateFilter(input),
        ...(input.type !== undefined && { type: input.type }),
        ...(input.categoryId !== undefined && { categoryId: input.categoryId }),
    };

    const [total, transactions] = await Promise.all([
        prisma.transaction.count({ where }),
        prisma.transaction.findMany({
            where,
            orderBy: { date: "desc" },
            take: input.limit,
            include: { category: { select: { name: true } } },
        }),
    ]);

    return {
        total,
        returned: transactions.length,
        transactions: transactions.map((transaction) => ({
            id: transaction.id,
            date: toIsoDate(transaction.date),
            type: transaction.type,
            amount: transaction.amount.toFixed(2),
            category: transaction.category.name,
            description: transaction.description,
        })),
    };
}

export async function getGoalsProgress(userId: string) {
    const [goals, sums] = await Promise.all([
        listSavingsGoalsByUser(userId),
        prisma.contribution.groupBy({
            by: ["goalId"],
            where: { goal: { userId } },
            _sum: { amount: true },
        }),
    ]);

    const saved = new Map(sums.map((sum) => [sum.goalId, sum._sum.amount]));

    return goals.map((goal) => {
        const currentAmount = saved.get(goal.id) ?? new Prisma.Decimal(0);

        return {
            id: goal.id,
            name: goal.name,
            status: goal.status,
            targetAmount: goal.targetAmount.toFixed(2),
            currentAmount: currentAmount.toFixed(2),
            remainingAmount: Prisma.Decimal.max(goal.targetAmount.minus(currentAmount), 0).toFixed(
                2,
            ),
            progressPercent: percent(currentAmount, goal.targetAmount),
            deadline: goal.deadline ? toIsoDate(goal.deadline) : null,
        };
    });
}

// Simulação pura, sem banco: aportes no fim de cada mês, juros compostos mensais.
export function simulateSavings(input: SimulateSavingsInput) {
    const { targetAmount, currentAmount, monthlyAmount, deadline, today } = input;
    const rate = Math.pow(1 + input.annualRatePercent / 100, 1 / 12) - 1;

    const result: {
        withMonthlyAmount?: { monthsToReach: number | null; estimatedDate: string | null };
        withDeadline?: { monthsAvailable: number; requiredMonthlyAmount: string | null };
    } = {};

    if (monthlyAmount !== undefined) {
        let balance = currentAmount;
        let months = 0;

        // Meio centavo de tolerância para o acúmulo de erro de ponto flutuante.
        while (balance < targetAmount - 0.005 && months < MAX_SIMULATED_MONTHS) {
            balance = balance * (1 + rate) + monthlyAmount;
            months++;
        }

        const reached = balance >= targetAmount - 0.005;
        result.withMonthlyAmount = {
            monthsToReach: reached ? months : null,
            estimatedDate: reached ? addMonths(today, months) : null,
        };
    }

    if (deadline !== undefined) {
        const months = monthsBetween(today, deadline);
        const growth = Math.pow(1 + rate, months);
        const missing = Math.max(targetAmount - currentAmount * growth, 0);
        const annuity = rate === 0 ? months : (growth - 1) / rate;

        // Arredonda para cima: um centavo a menos por mês não chegaria na meta.
        const required = Math.ceil(Number(((missing / annuity) * 100).toFixed(4))) / 100;

        result.withDeadline = {
            monthsAvailable: months,
            requiredMonthlyAmount: months === 0 ? null : required.toFixed(2),
        };
    }

    return result;
}
