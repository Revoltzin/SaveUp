import type { Budgets } from "./budgets";
import { formatMonthName } from "./dates";
import { formatDeadline, percent, type Goal } from "./goals";
import { formatMoney } from "./money";
import type { Streak } from "./streak";
import type { CategorySpending } from "./transactions";

export interface Reminder {
    /** Muda quando a situação muda, para um lembrete dispensado poder voltar. */
    id: string;
    title: string;
    detail: string;
    action: { label: string; goal: Goal } | { label: string; to: string };
}

interface ReminderData {
    /** Dia no formato AAAA-MM-DD. */
    today: string;
    goals: Goal[];
    streak: Streak | undefined;
    budgets: Budgets;
    spending: CategorySpending[];
}

const DAY = 86_400_000;
const SOON_DAYS = 30;
const URGENT_DAYS = 7;
const ALMOST_THERE = 90;
const NEAR_LIMIT = 80;

const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY;

/** Quantos aportes mensais cabem até o prazo, contando com um agora. */
function monthlyChances(today: string, deadline: string) {
    const index = (day: string) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7));
    const thisMonthCounts = deadline.slice(8) >= today.slice(8) ? 1 : 0;
    return Math.max(1, index(deadline) - index(today) + thisMonthCounts);
}

function deadlineTitle(name: string, days: number) {
    if (days === 0) return `O prazo de ${name} termina hoje`;
    if (days === 1) return `O prazo de ${name} termina amanhã`;
    return `Faltam ${days} dias para o prazo de ${name}`;
}

/** Um lembrete geral de meta, para o mês em que ainda não houve aporte. */
function monthlyReminder(goals: Goal[], today: string): Reminder | undefined {
    // A de prazo mais próximo; sem prazos, a mais adiantada.
    const [goal] = [...goals].sort(
        (a, b) =>
            (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999") ||
            b.saved / b.target - a.saved / a.target,
    );
    if (!goal) return undefined;

    const month = today.slice(0, 7);
    const remaining = goal.target - goal.saved;
    // Em reais inteiros, para cima: a menos, o valor não chegaria à meta.
    const monthly =
        goal.deadline &&
        Math.min(
            remaining,
            Math.ceil(remaining / monthlyChances(today, goal.deadline) / 100) * 100,
        );

    return {
        id: `month:${goal.id}:${month}`,
        title: `Lembre-se de ${goal.name} em ${formatMonthName(month)}`,
        detail: monthly
            ? `${formatDeadline(goal.deadline)}, guarde ${formatMoney(monthly)} por mês para chegar lá.`
            : `Você já guardou ${formatMoney(goal.saved)}. Faltam ${formatMoney(remaining)}.`,
        action: { label: "Registrar aporte", goal },
    };
}

/** Do mais urgente para o menos urgente, com no máximo um por meta e um por categoria. */
export function buildReminders({
    today,
    goals,
    streak,
    budgets,
    spending,
}: ReminderData): Reminder[] {
    const expired: Reminder[] = [];
    const urgent: Reminder[] = [];
    const soon: Reminder[] = [];
    const almost: Reminder[] = [];
    const others: Goal[] = [];

    const open = goals
        .filter((goal) => goal.saved < goal.target)
        .sort((a, b) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999"));

    for (const goal of open) {
        const remaining = formatMoney(goal.target - goal.saved);
        const days = goal.deadline ? daysBetween(today, goal.deadline) : Infinity;
        const contribute = { label: "Registrar aporte", goal };

        if (days < 0) {
            expired.push({
                id: `expired:${goal.id}:${goal.deadline}`,
                title: `O prazo de ${goal.name} terminou`,
                detail: `Faltam ${remaining}. Você pode escolher uma nova data.`,
                action: { label: "Ver meta", to: `/metas/${goal.id}` },
            });
        } else if (days <= SOON_DAYS) {
            const isUrgent = days <= URGENT_DAYS;
            (isUrgent ? urgent : soon).push({
                id: `${isUrgent ? "urgent" : "soon"}:${goal.id}:${goal.deadline}`,
                title: deadlineTitle(goal.name, days),
                detail: `Falta guardar ${remaining}.`,
                action: contribute,
            });
        } else if (percent(goal.saved, goal.target) >= ALMOST_THERE) {
            almost.push({
                id: `almost:${goal.id}`,
                title: `${goal.name} está quase lá`,
                detail: `Só faltam ${remaining}.`,
                action: contribute,
            });
        } else {
            others.push(goal);
        }
    }

    const over: Reminder[] = [];
    const near: Reminder[] = [];
    const month = today.slice(0, 7);
    const seeBudgets = { label: "Ver orçamentos", to: "/orcamentos" };

    for (const { categoryId, name, amount } of spending) {
        const limit = budgets[categoryId];
        if (limit === undefined) continue;

        if (amount > limit) {
            over.push({
                id: `over:${categoryId}:${month}`,
                title: `${name} passou do limite de ${formatMonthName(month)}`,
                detail: `São ${formatMoney(amount - limit)} acima dos ${formatMoney(limit)} planejados.`,
                action: seeBudgets,
            });
        } else if (percent(amount, limit) >= NEAR_LIMIT) {
            near.push({
                id: `near:${categoryId}:${month}`,
                title:
                    amount === limit
                        ? `${name} atingiu o limite de ${formatMonthName(month)}`
                        : `${name} está perto do limite de ${formatMonthName(month)}`,
                detail:
                    amount === limit
                        ? `Você já usou os ${formatMoney(limit)} planejados.`
                        : `Restam ${formatMoney(limit - amount)} até o fim do mês.`,
                action: seeBudgets,
            });
        }
    }

    const monthly = streak?.savedThisMonth === false ? monthlyReminder(others, today) : undefined;
    return [
        ...expired,
        ...urgent,
        ...over,
        ...soon,
        ...near,
        ...almost,
        ...(monthly ? [monthly] : []),
    ];
}

const STORAGE_KEY = "saveup:lembretes-dispensados";
const MAX_STORED = 200;

/** Ficam só neste navegador. Sem acesso ao armazenamento, a dispensa vale até recarregar. */
export function readDismissed(): string[] {
    try {
        const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
        return Array.isArray(stored) ? stored.filter((id) => typeof id === "string") : [];
    } catch {
        return [];
    }
}

export function storeDismissed(ids: string[]) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(ids.slice(-MAX_STORED)));
    } catch {
        // Navegação privada ou armazenamento cheio.
    }
}

export function clearDismissed() {
    try {
        localStorage.removeItem(STORAGE_KEY);
    } catch {
        // Sem acesso ao armazenamento, também não há o que apagar.
    }
}
