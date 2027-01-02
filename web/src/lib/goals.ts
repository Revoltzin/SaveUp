import { ApiError, patch, post, request } from "./api";
import { timeZoneParam } from "./dates";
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

export interface GoalInput {
    name: string;
    target: number;
    /** Vazio quando a meta não tem prazo. */
    deadline: string;
}

export interface Contribution {
    id: string;
    amount: number;
    createdAt: string;
}

function toGoal(goal: ApiGoal): Goal {
    return {
        id: goal.id,
        name: goal.name,
        target: toCents(goal.targetAmount),
        saved: toCents(goal.currentAmount),
        deadline: goal.deadline?.slice(0, 10) ?? null,
    };
}

export async function listGoals(): Promise<Goal[]> {
    const goals = await request<ApiGoal[]>("/goals");
    return goals.filter((goal) => goal.status !== "ARCHIVED").map(toGoal);
}

export async function getGoal(id: string): Promise<Goal> {
    return toGoal(await request<ApiGoal>(`/goals/${encodeURIComponent(id)}`));
}

export function createGoal({ name, target, deadline }: GoalInput) {
    return post<ApiGoal>(`/goals?${timeZoneParam()}`, {
        name,
        targetAmount: target / 100,
        ...(deadline && { deadline }),
    });
}

export function updateGoal(id: string, { name, target, deadline }: GoalInput) {
    return patch<ApiGoal>(`/goals/${id}?${timeZoneParam()}`, {
        name,
        targetAmount: target / 100,
        deadline: deadline || null,
    });
}

export function deleteGoal(id: string) {
    return request<null>(`/goals/${id}`, { method: "DELETE" });
}

export async function listContributions(goalId: string): Promise<Contribution[]> {
    const contributions = await request<{ id: string; amount: string; createdAt: string }[]>(
        `/goals/${encodeURIComponent(goalId)}/contributions`,
    );
    return contributions.map(({ id, amount, createdAt }) => ({
        id,
        amount: toCents(amount),
        createdAt,
    }));
}

export function addContribution(input: { goalId: string; amount: number }) {
    return post<unknown>(`/goals/${input.goalId}/contributions`, { amount: input.amount / 100 });
}

export async function deleteContribution(goalId: string, id: string) {
    try {
        await request<null>(`/goals/${goalId}/contributions/${id}`, { method: "DELETE" });
    } catch (error) {
        // Já removido, talvez em outra aba: o resultado é o que a pessoa queria.
        if (!(error instanceof ApiError && error.status === 404)) throw error;
    }
}

/** Porcentagem inteira, arredondada para baixo: 100% só quando a meta foi mesmo alcançada. */
export function percent(saved: number, target: number) {
    return target > 0 ? Math.min(100, Math.floor((saved / target) * 100)) : 0;
}

// O prazo é um dia, sem horário: lido em UTC para não mudar com o fuso.
const day = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "UTC" });

export function formatDeadline(deadline: string | null) {
    return deadline ? `Até ${day.format(new Date(deadline))}` : "Sem prazo";
}

const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" });

export function formatDate(isoDate: string) {
    return date.format(new Date(isoDate));
}
