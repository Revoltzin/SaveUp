import { useState } from "react";

import { formatMoney } from "../lib/money";
import type { CategorySpending } from "../lib/transactions";

const INITIAL_COUNT = 6;

/** Deve receber `key={mês}`, para a lista voltar recolhida ao trocar de mês. */
export function SpendingByCategory({ spending }: { spending: CategorySpending[] }) {
    const [expanded, setExpanded] = useState(false);
    const total = spending.reduce((sum, { amount }) => sum + amount, 0);
    const visible = expanded ? spending : spending.slice(0, INITIAL_COUNT);

    return (
        <section aria-labelledby="gastos" className="mt-16">
            <h2 id="gastos" className="font-display text-4xl">
                Para onde foi o dinheiro
            </h2>
            <ul id="gastos-lista" className="mt-8 grid gap-x-16 gap-y-7 md:grid-cols-2">
                {visible.map(({ categoryId, name, amount }) => {
                    const share = (amount / total) * 100;
                    return (
                        <li key={categoryId}>
                            <div className="flex items-baseline justify-between gap-6">
                                <p className="min-w-0 text-lg font-medium wrap-break-word">
                                    {name}
                                </p>
                                <p className="shrink-0">
                                    <span className="text-lg font-medium">
                                        {formatMoney(amount)}
                                    </span>
                                    <span className="ml-3 inline-block min-w-10 text-right text-paper/75">
                                        {share < 1 ? "<1" : Math.round(share)}%
                                    </span>
                                </p>
                            </div>
                            <div className="mt-3 h-1 bg-paper/20" aria-hidden="true">
                                <div
                                    className="h-full min-w-0.5 bg-green-line"
                                    style={{ width: `${share}%` }}
                                />
                            </div>
                        </li>
                    );
                })}
            </ul>
            {spending.length > INITIAL_COUNT && (
                <button
                    type="button"
                    aria-expanded={expanded}
                    aria-controls="gastos-lista"
                    onClick={() => setExpanded(!expanded)}
                    className="mt-5 py-3 font-medium underline decoration-paper/30 decoration-1 underline-offset-6 transition-colors hover:text-green-line hover:decoration-green-line"
                >
                    {expanded ? "Mostrar menos" : `Ver todas as ${spending.length} categorias`}
                </button>
            )}
        </section>
    );
}
