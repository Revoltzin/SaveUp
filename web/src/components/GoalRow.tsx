import { Link } from "react-router";

import { formatDeadline, percent, type Goal } from "../lib/goals";
import { formatMoney } from "../lib/money";
import { secondaryButton } from "./buttonStyles";

export function GoalRow({ goal, onContribute }: { goal: Goal; onContribute: () => void }) {
    const progress = percent(goal.saved, goal.target);
    const remaining = goal.target - goal.saved;

    return (
        <li className="grid gap-x-12 gap-y-5 border-t border-paper/20 py-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] md:items-center">
            <div>
                <h3 className="font-display text-2xl leading-tight wrap-break-word">
                    <Link
                        to={`/metas/${goal.id}`}
                        className="underline decoration-paper/30 decoration-1 underline-offset-6 transition-colors hover:text-green-line hover:decoration-green-line"
                    >
                        {goal.name}
                    </Link>
                </h3>
                <p className="mt-1 text-paper/75">{formatDeadline(goal.deadline)}</p>
            </div>
            <div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <p>
                        <span className="text-lg font-medium">{formatMoney(goal.saved)}</span>{" "}
                        <span className="text-paper/75">de {formatMoney(goal.target)}</span>
                    </p>
                    <p className="font-medium text-green-line">{progress}%</p>
                </div>
                <div className="mt-3 h-1 bg-paper/20" aria-hidden="true">
                    <div
                        className="h-full bg-green-line transition-[width] duration-500"
                        style={{ width: `${progress}%` }}
                    />
                </div>
                <p className="mt-3 text-sm text-paper/75">
                    {remaining > 0 ? `Faltam ${formatMoney(remaining)}` : "Meta alcançada"}
                </p>
            </div>
            <button
                type="button"
                onClick={onContribute}
                aria-label={`Registrar aporte em ${goal.name}`}
                className={secondaryButton}
            >
                Registrar aporte
            </button>
        </li>
    );
}
