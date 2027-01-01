import { formatDate } from "../lib/goals";
import type { Milestone } from "../lib/milestones";
import { formatMoney } from "../lib/money";
import { Rosette } from "./Rosette";

export function Milestones({ milestones }: { milestones: Milestone[] }) {
    return (
        <section aria-labelledby="marcos" className="mt-16">
            <h2 id="marcos" className="font-display text-4xl">
                Marcos
            </h2>
            <ol className="mt-8 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
                {milestones.map(({ percent, amount, reachedAt }) => (
                    <li key={percent} className="flex flex-col items-center text-center">
                        <Rosette
                            small
                            label={reachedAt ? "S" : ""}
                            className={`size-32 text-green-line lg:size-40 ${reachedAt ? "" : "opacity-25"}`}
                        />
                        <p
                            className={`mt-4 font-display text-3xl ${reachedAt ? "" : "text-paper/75"}`}
                        >
                            {percent}%
                        </p>
                        <p className="mt-1 text-paper/75">
                            {reachedAt ? (
                                <>
                                    <span className="sr-only">Alcançado em </span>
                                    <time dateTime={reachedAt}>{formatDate(reachedAt)}</time>
                                </>
                            ) : (
                                `Com ${formatMoney(amount)}`
                            )}
                        </p>
                    </li>
                ))}
            </ol>
        </section>
    );
}
