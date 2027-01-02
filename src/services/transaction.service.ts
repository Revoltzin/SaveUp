import prisma from "../lib/prisma";
import AppError from "../errors/AppError";
import { TransactionType } from "../generated/prisma/client";
import { addMonths, startOfDay } from "../utils/date";
import { getCategoryById } from "./category.service";

interface CreateTransactionInput {
    userId: string;
    categoryId: string;
    amount: number;
    type: TransactionType;
    description?: string | undefined;
    date: Date;
}

interface UpdateTransactionInput {
    categoryId?: string | undefined;
    amount?: number | undefined;
    type?: TransactionType | undefined;
    description?: string | null | undefined;
    date?: Date | undefined;
}

async function assertCategoryMatches(categoryId: string, userId: string, type: TransactionType) {
    const category = await getCategoryById(categoryId, userId);
    if (category.type !== type) {
        throw new AppError(400, "Category type must match the transaction type");
    }
}

export async function createTransaction({
    userId,
    categoryId,
    amount,
    type,
    description,
    date,
}: CreateTransactionInput) {
    await assertCategoryMatches(categoryId, userId, type);

    return prisma.transaction.create({
        data: { userId, categoryId, amount, type, description: description ?? null, date },
    });
}

/** `month` no formato AAAA-MM; sem ele, lista tudo. */
export async function listTransactionsByUser(userId: string, month?: string) {
    const firstDay = `${month}-01`;
    return prisma.transaction.findMany({
        where: {
            userId,
            ...(month !== undefined && {
                date: { gte: startOfDay(firstDay), lt: startOfDay(addMonths(firstDay, 1)) },
            }),
        },
        orderBy: { date: "desc" },
    });
}

export async function getTransactionById(id: string, userId: string) {
    const transaction = await prisma.transaction.findFirst({
        where: { id, userId },
    });

    if (!transaction) throw new AppError(404, "Transaction not found");

    return transaction;
}

export async function updateTransaction(id: string, userId: string, data: UpdateTransactionInput) {
    const current = await getTransactionById(id, userId);

    if (data.categoryId !== undefined || data.type !== undefined) {
        await assertCategoryMatches(
            data.categoryId ?? current.categoryId,
            userId,
            data.type ?? current.type,
        );
    }

    return prisma.transaction.update({
        where: { id },
        data: {
            ...(data.categoryId !== undefined && { categoryId: data.categoryId }),
            ...(data.amount !== undefined && { amount: data.amount }),
            ...(data.type !== undefined && { type: data.type }),
            ...(data.description !== undefined && { description: data.description }),
            ...(data.date !== undefined && { date: data.date }),
        },
    });
}

export async function deleteTransaction(id: string, userId: string) {
    await getTransactionById(id, userId);

    await prisma.transaction.delete({ where: { id } });
}
