import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { AppHeader } from "../components/AppHeader";
import { BudgetDialog } from "../components/BudgetDialog";
import { secondaryButton } from "../components/buttonStyles";
import { LoadError, Notice } from "../components/feedback";
import { listBudgets } from "../lib/budgets";
import { formatMonth, today } from "../lib/dates";
import { formatMoney } from "../lib/money";
import { listCategories, listTransactions, spendingByCategory } from "../lib/transactions";

interface CategoryBudget {
    categoryId: string;
    name: string;
    spent: number;
    limit: number | undefined;
}

interface LimitedBudget extends CategoryBudget {
    limit: number;
}

const hasLimit = (item: CategoryBudget): item is LimitedBudget => item.limit !== undefined;

export function Budgets() {
    const transactions = useQuery({ queryKey: ["transactions"], queryFn: listTransactions });
    const categories = useQuery({ queryKey: ["categories"], queryFn: listCategories });
    const budgets = useQuery({ queryKey: ["budgets"], queryFn: listBudgets });

    const [editing, setEditing] = useState<CategoryBudget>();
    const [notice, setNotice] = useState("");

    const error = transactions.error ?? categories.error ?? budgets.error;
    const month = today().slice(0, 7);

    let items: CategoryBudget[] | undefined;
    if (transactions.data && categories.data && budgets.data) {
        const limits = budgets.data;
        const spent = new Map(
            spendingByCategory(
                transactions.data.filter(({ day }) => day.startsWith(month)),
                new Map(),
            ).map(({ categoryId, amount }) => [categoryId, amount]),
        );
        items = categories.data
            .filter(({ id, type }) => type === "EXPENSE" || limits[id] !== undefined)
            .map(({ id, name }) => ({
                categoryId: id,
                name,
                spent: spent.get(id) ?? 0,
                limit: limits[id],
            }));
    }

    // Primeiro o que está mais perto do limite, ou mais além dele.
    const limited = items
        ?.filter(hasLimit)
        .sort((a, b) => b.spent / b.limit - a.spent / a.limit || b.limit - a.limit);
    const unlimited = items?.filter((item) => !hasLimit(item)).sort((a, b) => b.spent - a.spent);

    const edit = (item: CategoryBudget) => {
        setNotice("");
        setEditing(item);
    };

    return (
        <div className="min-h-svh bg-green-deep text-paper">
            <div className="mx-auto max-w-6xl px-6 pb-20 sm:px-10">
                <AppHeader />

                <main>
                    {error && <LoadError error={error} />}
                    {limited && unlimited && (
                        <>
                            {limited.length > 0 ? (
                                <>
                                    <BudgetSummary month={month} budgets={limited} />
                                    <ul className="mt-14 border-b border-paper/20">
                                        {limited.map((item) => (
                                            <BudgetRow
                                                key={item.categoryId}
                                                budget={item}
                                                onEdit={() => edit(item)}
                                            />
                                        ))}
                                    </ul>
                                </>
                            ) : (
                                <section className="pt-10">
                                    <h1 className="max-w-3xl font-display text-5xl leading-tight sm:text-6xl">
                                        Quanto você quer gastar por mês?
                                    </h1>
                                    <p className="mt-5 max-w-xl text-lg leading-relaxed text-paper/80">
                                        Defina um limite para as categorias que quer acompanhar.
                                        Aqui você vê quanto ainda pode gastar em cada uma.
                                    </p>
                                </section>
                            )}

                            {unlimited.length > 0 && (
                                <section aria-labelledby="sem-limite" className="mt-16">
                                    <h2 id="sem-limite" className="pb-7 font-display text-4xl">
                                        {limited.length > 0 ? "Sem limite" : "Suas categorias"}
                                    </h2>
                                    <ul className="grid gap-x-16 md:grid-cols-2">
                                        {unlimited.map((item) => (
                                            <li
                                                key={item.categoryId}
                                                className="flex items-center justify-between gap-6 border-t border-paper/20 py-5"
                                            >
                                                <div className="min-w-0">
                                                    <h3 className="text-lg font-medium wrap-break-word">
                                                        {item.name}
                                                    </h3>
                                                    <p className="text-paper/75">
                                                        {item.spent > 0
                                                            ? `${formatMoney(item.spent)} neste mês`
                                                            : "Nenhum gasto neste mês"}
                                                    </p>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => edit(item)}
                                                    aria-label={`Definir limite de ${item.name}`}
                                                    className="-mr-3 shrink-0 px-3 py-3 font-medium text-green-line transition-colors hover:text-paper"
                                                >
                                                    Definir limite
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                            )}
                        </>
                    )}
                    <Notice message={notice} />
                </main>
            </div>

            {editing && (
                <BudgetDialog
                    {...editing}
                    onClose={() => setEditing(undefined)}
                    onDone={(message) => {
                        setEditing(undefined);
                        setNotice(message);
                    }}
                />
            )}
        </div>
    );
}

function BudgetSummary({ month, budgets }: { month: string; budgets: LimitedBudget[] }) {
    const limit = budgets.reduce((sum, item) => sum + item.limit, 0);
    const spent = budgets.reduce((sum, item) => sum + item.spent, 0);
    const exceeded = spent > limit;
    const value = formatMoney(Math.abs(limit - spent));
    const size =
        value.length > 12 ? "text-4xl sm:text-5xl xl:text-7xl" : "text-5xl sm:text-7xl lg:text-8xl";

    return (
        <section className="pt-4">
            <h1 className="py-2.5 text-lg font-medium">{formatMonth(month)}</h1>
            <div className="mt-8 grid gap-10 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
                <div>
                    <p className="text-lg text-paper/80">
                        {exceeded ? "Acima dos seus limites" : "Ainda pode gastar"}
                    </p>
                    <p
                        className={`mt-2 font-display leading-none ${size} ${exceeded ? "text-alert" : ""}`}
                    >
                        {value}
                    </p>
                </div>
                <dl className="flex flex-wrap gap-x-12 gap-y-5">
                    <div>
                        <dt className="text-paper/80">Limite total</dt>
                        <dd className="mt-1 font-display text-3xl">{formatMoney(limit)}</dd>
                    </div>
                    <div>
                        <dt className="text-paper/80">Já gasto</dt>
                        <dd className="mt-1 font-display text-3xl">{formatMoney(spent)}</dd>
                    </div>
                </dl>
            </div>
        </section>
    );
}

function BudgetRow({ budget, onEdit }: { budget: LimitedBudget; onEdit: () => void }) {
    const { name, spent, limit } = budget;
    const remaining = limit - spent;
    const exceeded = remaining < 0;
    const used = (spent / limit) * 100;
    // 100% aparece só quando o gasto é igual ao limite.
    const percent = exceeded ? Math.max(101, Math.round(used)) : Math.floor(used);

    return (
        <li className="grid gap-x-12 gap-y-5 border-t border-paper/20 py-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] md:items-center">
            <h2 className="font-display text-2xl leading-tight wrap-break-word">{name}</h2>
            <div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <p>
                        <span className="text-lg font-medium">{formatMoney(spent)}</span>{" "}
                        <span className="text-paper/75">de {formatMoney(limit)}</span>
                    </p>
                    <p className={`font-medium ${exceeded ? "text-alert" : "text-green-line"}`}>
                        {percent}%
                    </p>
                </div>
                <div className="mt-3 h-1 bg-paper/20" aria-hidden="true">
                    <div
                        className={`h-full transition-[width] duration-500 ${exceeded ? "bg-alert" : "bg-green-line"}`}
                        style={{ width: `${Math.min(used, 100)}%` }}
                    />
                </div>
                <p className={`mt-3 text-sm ${exceeded ? "text-alert" : "text-paper/75"}`}>
                    {exceeded
                        ? `${formatMoney(-remaining)} acima do limite`
                        : remaining === 0
                          ? "Limite atingido"
                          : `Restam ${formatMoney(remaining)}`}
                </p>
            </div>
            <button
                type="button"
                onClick={onEdit}
                aria-label={`Alterar limite de ${name}`}
                className={secondaryButton}
            >
                Alterar limite
            </button>
        </li>
    );
}
