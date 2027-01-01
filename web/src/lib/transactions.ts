import { ApiError, patch, post, request } from "./api";
import { toCents } from "./money";

export type TransactionType = "INCOME" | "EXPENSE";

export interface Category {
    id: string;
    name: string;
    type: TransactionType;
}

interface ApiTransaction {
    id: string;
    categoryId: string;
    amount: string;
    type: TransactionType;
    description: string | null;
    date: string;
    createdAt: string;
}

export interface Transaction {
    id: string;
    categoryId: string;
    /** Em centavos, sempre positivo; `type` diz se entra ou sai. */
    amount: number;
    type: TransactionType;
    description: string;
    /** Dia no formato AAAA-MM-DD. */
    day: string;
}

export interface TransactionInput {
    type: TransactionType;
    amount: number;
    description: string;
    day: string;
    /** Uma categoria existente, ou o nome de uma nova. */
    category: { id: string } | { name: string };
}

/** Mais recentes primeiro; no mesmo dia, vale a ordem de registro. */
export async function listTransactions(): Promise<Transaction[]> {
    const transactions = await request<ApiTransaction[]>("/transactions");
    return transactions
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
        .map((transaction) => ({
            id: transaction.id,
            categoryId: transaction.categoryId,
            amount: toCents(transaction.amount),
            type: transaction.type,
            description: transaction.description ?? "",
            day: transaction.date.slice(0, 10),
        }));
}

/** Quem ainda não tem categorias recebe as iniciais. */
export async function listCategories(): Promise<Category[]> {
    const categories = await request<Category[]>("/categories");
    return categories.length > 0 ? categories : post<Category[]>("/categories/defaults");
}

export function createCategory(input: { name: string; type: TransactionType }) {
    return post<Category>("/categories", input);
}

export function saveTransaction(
    id: string | undefined,
    { type, amount, description, day }: TransactionInput,
    categoryId: string,
) {
    const body = { type, amount: amount / 100, date: day, categoryId };
    return id
        ? patch<unknown>(`/transactions/${id}`, { ...body, description: description || null })
        : post<unknown>("/transactions", { ...body, ...(description && { description }) });
}

export async function deleteTransaction(id: string) {
    try {
        await request<null>(`/transactions/${id}`, { method: "DELETE" });
    } catch (error) {
        // Já removido, talvez em outra aba: o resultado é o que a pessoa queria.
        if (!(error instanceof ApiError && error.status === 404)) throw error;
    }
}
