import { todayInBrazil } from "../utils/date";
import { getFinancialSummary, getGoalsProgress } from "./insight.service";
import { getStreak } from "./streak.service";

// Mesmos limites dos lembretes do painel (web/src/lib/reminders.ts).
const SOON_DAYS = 30;
const ALMOST_THERE = 90;
const NEAR_LIMIT = 80;
// O e-mail é semanal: um prazo vencido é lembrado uma vez, não para sempre.
const EXPIRED_DAYS = 7;

const DAY = 24 * 60 * 60 * 1000;
const monthName = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" });

function deadlineText(name: string, days: number) {
    if (days < 0) return `O prazo de ${name} terminou`;
    if (days === 0) return `O prazo de ${name} termina hoje`;
    if (days === 1) return `O prazo de ${name} termina amanhã`;
    return `Faltam ${days} dias para o prazo de ${name}`;
}

/**
 * Frases para o resumo por e-mail, da mais urgente para a menos urgente. Não trazem valores em
 * dinheiro: outras pessoas podem ver a caixa de entrada.
 */
export async function listReminders(
    userId: string,
    budgets: { categoryId: string; amount: number }[],
): Promise<string[]> {
    const today = todayInBrazil();
    const [allGoals, streak, { byCategory }] = await Promise.all([
        getGoalsProgress(userId),
        getStreak(userId, "America/Sao_Paulo"),
        getFinancialSummary(userId, { from: `${today.slice(0, 7)}-01`, to: today }),
    ]);
    const month = monthName.format(new Date(today));

    const goals = allGoals.filter(
        (goal) => goal.status !== "ARCHIVED" && Number(goal.remainingAmount) > 0,
    );
    const withDays = goals.map((goal) => ({
        ...goal,
        days: goal.deadline ? (Date.parse(goal.deadline) - Date.parse(today)) / DAY : Infinity,
    }));
    const deadlines = withDays
        .filter(({ days }) => days >= -EXPIRED_DAYS && days <= SOON_DAYS)
        .sort((a, b) => a.days - b.days)
        .map(({ name, days }) => deadlineText(name, days));

    const limits = new Map(budgets.map(({ categoryId, amount }) => [categoryId, amount]));
    const over: string[] = [];
    const near: string[] = [];
    for (const { categoryId, category, type, total } of byCategory) {
        const limit = limits.get(categoryId);
        if (type !== "EXPENSE" || limit === undefined) continue;
        const spent = Number(total);
        if (spent > limit) over.push(`${category} passou do limite de ${month}`);
        else if (spent === limit) near.push(`${category} atingiu o limite de ${month}`);
        else if (spent * 100 >= limit * NEAR_LIMIT) {
            near.push(`${category} está perto do limite de ${month}`);
        }
    }

    // Só em mês sem aporte, e uma meta só: a mais adiantada entre as que têm tempo.
    const [next] = streak.savedThisMonth
        ? []
        : withDays
              .filter(({ days }) => days > SOON_DAYS)
              .sort((a, b) => Number(b.progressPercent) - Number(a.progressPercent));
    const contribution = next
        ? Number(next.progressPercent) >= ALMOST_THERE
            ? [`${next.name} está quase lá`]
            : [`Lembre-se de ${next.name} em ${month}`]
        : [];

    return [...deadlines, ...over, ...near, ...contribution];
}
