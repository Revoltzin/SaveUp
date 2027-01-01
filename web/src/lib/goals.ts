import { post, request } from "./api";
import { toCents } from "./money";

interface ApiGoal {
    id: string;
    name: string;
    targetAmount: string;
    currentAmount: string;
    deadline: string | null;
    status: "ACTIVE" | "COMPLETED" | "ARCHIVED";
}

/** Valores em centavos, para somar sem erro de arredondamento. */
export interface Goal {
    id: string;
    name: string;
    target: number;
    saved: number;
    /** Dia no formato AAAA-MM-DD. */
    deadline: string | null;
}

export async function listGoals(): Promise<Goal[]> {
    const goals = await request<ApiGoal[]>("/goals");
    return goals
        .filter((goal) => goal.status !== "ARCHIVED")
        .map((goal) => ({
            id: goal.id,
            name: goal.name,
            target: toCents(goal.targetAmount),
            saved: toCents(goal.currentAmount),
            deadline: goal.deadline?.slice(0, 10) ?? null,
        }));
}

export function createGoal(input: { name: string; target: number; deadline: string }) {
    return post<ApiGoal>("/goals", {
        name: input.name,
        targetAmount: input.target / 100,
        ...(input.deadline && { deadline: input.deadline }),
    });
}

export function addContribution(input: { goalId: string; amount: number }) {
    return post<unknown>(`/goals/${input.goalId}/contributions`, { amount: input.amount / 100 });
}

/** Porcentagem inteira, arredondada para baixo: 100% só quando a meta foi mesmo alcançada. */
export function percent(saved: number, target: number) {
    return target > 0 ? Math.min(100, Math.floor((saved / target) * 100)) : 0;
}
