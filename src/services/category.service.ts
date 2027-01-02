import prisma from "../lib/prisma";
import AppError from "../errors/AppError";
import { Prisma, TransactionType } from "../generated/prisma/client";

interface CreateCategoryInput {
    userId: string;
    name: string;
    type: TransactionType;
    icon?: string | undefined;
}

interface UpdateCategoryInput {
    name?: string | undefined;
    type?: TransactionType | undefined;
    icon?: string | null | undefined;
}

export async function createCategory({ userId, name, type, icon }: CreateCategoryInput) {
    return prisma.category.create({
        data: { userId, name, type, icon: icon ?? null },
    });
}

export async function listCategoriesByUser(userId: string) {
    return prisma.category.findMany({
        where: { userId },
        orderBy: { name: "asc" },
    });
}

const DEFAULT_CATEGORIES: { name: string; type: TransactionType }[] = [
    { name: "Moradia", type: "EXPENSE" },
    { name: "Contas da casa", type: "EXPENSE" },
    { name: "Mercado", type: "EXPENSE" },
    { name: "Transporte", type: "EXPENSE" },
    { name: "Saúde", type: "EXPENSE" },
    { name: "Educação", type: "EXPENSE" },
    { name: "Lazer", type: "EXPENSE" },
    { name: "Outras despesas", type: "EXPENSE" },
    { name: "Salário", type: "INCOME" },
    { name: "Renda extra", type: "INCOME" },
    { name: "Outras receitas", type: "INCOME" },
];

/** Cria as categorias iniciais só para quem ainda não tem nenhuma. */
export async function ensureDefaultCategories(userId: string) {
    await prisma.$transaction(async (tx) => {
        // Trava a linha da pessoa: duas chamadas simultâneas não duplicam as categorias.
        await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
        const count = await tx.category.count({ where: { userId } });
        if (count > 0) return;

        await tx.category.createMany({
            data: DEFAULT_CATEGORIES.map((category) => ({ ...category, userId })),
        });
    });

    return listCategoriesByUser(userId);
}

export async function getCategoryById(id: string, userId: string) {
    const category = await prisma.category.findFirst({
        where: { id, userId },
    });

    if (!category) throw new AppError(404, "Category not found");

    return category;
}

export async function updateCategory(id: string, userId: string, data: UpdateCategoryInput) {
    const category = await getCategoryById(id, userId);

    // Os lançamentos e limites já ligados à categoria ficariam com o tipo errado.
    if (data.type !== undefined && data.type !== category.type) {
        const [transactions, budgets] = await Promise.all([
            prisma.transaction.count({ where: { categoryId: id } }),
            prisma.budget.count({ where: { categoryId: id } }),
        ]);
        if (transactions + budgets > 0) {
            throw new AppError(409, "Category type cannot change while it has linked records");
        }
    }

    return prisma.category.update({
        where: { id },
        data: {
            ...(data.name !== undefined && { name: data.name }),
            ...(data.type !== undefined && { type: data.type }),
            ...(data.icon !== undefined && { icon: data.icon }),
        },
    });
}

export async function deleteCategory(id: string, userId: string) {
    await getCategoryById(id, userId);

    try {
        await prisma.category.delete({ where: { id } });
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
            throw new AppError(409, "Category still has transactions or budgets linked to it");
        }
        throw error;
    }
}
