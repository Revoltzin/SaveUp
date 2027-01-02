import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Link } from "react-router";

import { listBudgets } from "../lib/budgets";
import { today } from "../lib/dates";
import type { Goal } from "../lib/goals";
import { buildReminders, readDismissed, storeDismissed } from "../lib/reminders";
import { getStreak } from "../lib/streak";
import { listCategories, monthQuery, spendingByCategory } from "../lib/transactions";

const MAX_SHOWN = 3;

const actionStyle =
    "-ml-3 px-3 py-3 font-medium text-green-line transition-colors hover:text-paper";

interface RemindersProps {
    goals: Goal[];
    onContribute: (goal: Goal) => void;
}

export function Reminders({ goals, onContribute }: RemindersProps) {
    const day = today();
    const streak = useQuery({ queryKey: ["goals", "streak"], queryFn: getStreak });
    const budgets = useQuery({ queryKey: ["budgets"], queryFn: listBudgets });
    // Sem nenhum limite definido, os gastos não geram lembrete.
    const enabled = Object.keys(budgets.data ?? {}).length > 0;
    const transactions = useQuery({ ...monthQuery(day.slice(0, 7)), enabled });
    const categories = useQuery({ queryKey: ["categories"], queryFn: listCategories, enabled });

    const [dismissed, setDismissed] = useState(readDismissed);
    const [expanded, setExpanded] = useState(false);
    const heading = useRef<HTMLHeadingElement>(null);

    // Aparecem todos juntos. O que falhar fica de fora, sem atrapalhar o painel.
    if ([streak, budgets, transactions, categories].some(({ isLoading }) => isLoading)) return null;

    const names = new Map(categories.data?.map(({ id, name }) => [id, name]));
    const reminders = buildReminders({
        today: day,
        goals,
        streak: streak.data,
        budgets: budgets.data ?? {},
        spending:
            transactions.data && categories.data
                ? spendingByCategory(transactions.data.items, names)
                : [],
    }).filter(({ id }) => !dismissed.includes(id));
    if (reminders.length === 0) return null;

    const dismiss = (id: string) => {
        const next = [...readDismissed(), id];
        storeDismissed(next);
        setDismissed((current) => [...current, id]);
        // O botão clicado some: o foco segue para um título que continua na página.
        (reminders.length > 1 ? heading.current : document.getElementById("metas"))?.focus({
            preventScroll: true,
        });
    };

    const hidden = reminders.length - MAX_SHOWN;

    return (
        <section aria-labelledby="lembretes" className="mt-14">
            <h2
                id="lembretes"
                ref={heading}
                tabIndex={-1}
                className="pb-5 font-display text-3xl outline-none"
            >
                Lembretes
            </h2>
            <ul>
                {reminders
                    .slice(0, expanded ? undefined : MAX_SHOWN)
                    .map(({ id, title, detail, action }) => (
                        <li
                            key={id}
                            className="grid gap-x-12 gap-y-1 border-t border-paper/20 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
                        >
                            <div>
                                <h3 className="text-lg font-medium wrap-break-word">{title}</h3>
                                <p className="mt-0.5 text-paper/75">{detail}</p>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                                {"goal" in action ? (
                                    <button
                                        type="button"
                                        onClick={() => onContribute(action.goal)}
                                        aria-label={`${action.label} em ${action.goal.name}`}
                                        className={actionStyle}
                                    >
                                        {action.label}
                                    </button>
                                ) : (
                                    <Link to={action.to} className={actionStyle}>
                                        {action.label}
                                    </Link>
                                )}
                                <button
                                    type="button"
                                    onClick={() => dismiss(id)}
                                    aria-label={`Dispensar lembrete: ${title}`}
                                    className="-mr-3 px-3 py-3 text-paper/75 transition-colors hover:text-paper"
                                >
                                    Dispensar
                                </button>
                            </div>
                        </li>
                    ))}
            </ul>
            {hidden > 0 && (
                <button
                    type="button"
                    onClick={() => setExpanded(!expanded)}
                    aria-expanded={expanded}
                    className={actionStyle}
                >
                    {expanded ? "Mostrar menos" : `Mostrar mais ${hidden}`}
                </button>
            )}
        </section>
    );
}
