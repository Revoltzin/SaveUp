import { formatMonthName, shiftMonth } from "../lib/dates";
import type { Streak } from "../lib/streak";

const MONTHS_SHOWN = 12;

const count = (months: number) => `${months} ${months === 1 ? "mês" : "meses"}`;

function describe({ current, best, savedThisMonth, thisMonth }: Streak) {
    const month = formatMonthName(thisMonth);
    if (best === 0) {
        return {
            title: "Sua sequência começa no primeiro aporte",
            detail: "Ela cresce a cada mês em que você guarda algum valor.",
        };
    }

    const record = best > current ? ` Seu recorde é de ${count(best)}.` : "";
    if (current === 0) {
        return {
            title: "Comece uma nova sequência",
            detail: `Um aporte em ${month} já conta.${record}`,
        };
    }
    return {
        title: `${count(current)} ${current === 1 ? "guardando" : "seguidos guardando"}`,
        detail: savedThisMonth
            ? `Você já guardou em ${month}.${record}`
            : `Guarde algum valor em ${month} para chegar a ${count(current + 1)}.${record}`,
    };
}

export function StreakSummary({ streak }: { streak: Streak }) {
    const { title, detail } = describe(streak);
    const saved = new Set(streak.months);
    const months = Array.from({ length: MONTHS_SHOWN }, (_, i) =>
        shiftMonth(streak.thisMonth, i + 1 - MONTHS_SHOWN),
    );

    return (
        <section
            aria-labelledby="sequencia"
            className="mt-14 grid items-center gap-x-16 gap-y-8 border-y border-paper/20 py-8 lg:grid-cols-2"
        >
            <div>
                <h2 id="sequencia" className="font-display text-3xl leading-tight text-balance">
                    {title}
                </h2>
                <p className="mt-2 text-paper/80">{detail}</p>
            </div>
            <ol aria-label="Últimos 12 meses" className="grid grid-cols-12">
                {months.map((month) => {
                    const name = formatMonthName(month);
                    const isSaved = saved.has(month);
                    return (
                        <li key={month} className="flex flex-col items-center gap-3">
                            <span
                                aria-hidden="true"
                                className={`size-4 rounded-full border ${
                                    isSaved ? "border-green-line bg-green-line" : "border-paper/45"
                                }`}
                            />
                            <span
                                aria-hidden="true"
                                className={`text-sm ${
                                    month === streak.thisMonth
                                        ? "font-medium text-paper"
                                        : "text-paper/75"
                                }`}
                            >
                                {name.slice(0, 3)}
                            </span>
                            <span className="sr-only">
                                {name}: {isSaved ? "guardou" : "sem aporte"}
                            </span>
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}
