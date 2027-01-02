import prisma from "../lib/prisma";

/** Conta meses em sequência: o índice de dezembro é vizinho do de janeiro. */
function toIndex(month: string) {
    const [year = 0, number = 0] = month.split("-").map(Number);
    return year * 12 + number;
}

/**
 * Meses seguidos com pelo menos um aporte, em qualquer meta.
 * O mês atual só quebra a sequência depois que termina.
 */
export async function getStreak(userId: string, timeZone: string) {
    const contributions = await prisma.contribution.findMany({
        where: { goal: { userId } },
        select: { createdAt: true },
        orderBy: { createdAt: "asc" },
    });

    // O mês depende do fuso: 1º de janeiro às 2h em UTC ainda é dezembro no Brasil.
    const format = new Intl.DateTimeFormat("en-CA", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    });
    const monthOf = (date: Date) => format.format(date).slice(0, 7);

    const months = [...new Set(contributions.map(({ createdAt }) => monthOf(createdAt)))];
    const thisMonth = monthOf(new Date());

    let best = 0;
    let run = 0;
    let previous = -1;
    for (const index of months.map(toIndex)) {
        run = index === previous + 1 ? run + 1 : 1;
        best = Math.max(best, run);
        previous = index;
    }

    const isAlive = previous >= toIndex(thisMonth) - 1;
    return {
        current: isAlive ? run : 0,
        best,
        savedThisMonth: months.includes(thisMonth),
        thisMonth,
        months,
    };
}
