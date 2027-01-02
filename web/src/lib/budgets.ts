import { put, request } from "./api";
import { toCents } from "./money";

/** Limite mensal em centavos, por id de categoria. */
export type Budgets = Record<string, number>;

export async function listBudgets(): Promise<Budgets> {
    const budgets = await request<{ categoryId: string; amount: string }[]>("/budgets");
    return Object.fromEntries(
        budgets.map(({ categoryId, amount }) => [categoryId, toCents(amount)]),
    );
}

export function saveBudget(categoryId: string, limit: number) {
    return put<unknown>(`/budgets/${categoryId}`, { amount: limit / 100 });
}

export function removeBudget(categoryId: string) {
    return request<null>(`/budgets/${categoryId}`, { method: "DELETE" });
}
