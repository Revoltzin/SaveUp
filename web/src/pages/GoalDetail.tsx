import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { primaryButton, secondaryButton } from "../components/buttonStyles";
import { LoadError, Notice } from "../components/feedback";
import { ContributionDialog, DeleteGoalDialog, GoalFormDialog } from "../components/GoalDialogs";
import { ProgressSeal } from "../components/ProgressSeal";
import { ApiError } from "../lib/api";
import {
    formatDeadline,
    getGoal,
    listContributions,
    percent,
    type Contribution,
    type Goal,
} from "../lib/goals";
import { formatMoney } from "../lib/money";

const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" });

export function GoalDetail() {
    const navigate = useNavigate();
    const { id = "" } = useParams();
    const goal = useQuery({ queryKey: ["goals", id], queryFn: () => getGoal(id) });
    const contributions = useQuery({
        queryKey: ["goals", id, "contributions"],
        queryFn: () => listContributions(id),
    });

    const [dialog, setDialog] = useState<"contribute" | "edit" | "delete">();
    const [notice, setNotice] = useState("");

    const error = goal.error ?? contributions.error;
    const notFound = error instanceof ApiError && error.status === 404;

    const closeDialog = () => setDialog(undefined);
    const finishDialog = (message: string) => {
        closeDialog();
        setNotice(message);
    };
    const openDialog = (next: "contribute" | "edit" | "delete") => {
        setNotice("");
        setDialog(next);
    };

    return (
        <div className="min-h-svh bg-green-deep text-paper">
            <div className="mx-auto max-w-6xl px-6 pb-20 sm:px-10">
                <header className="py-6">
                    <Link
                        to="/inicio"
                        className="-ml-3 inline-block px-3 py-2 font-medium transition-colors hover:text-green-line"
                    >
                        ← Suas metas
                    </Link>
                </header>

                <main>
                    {notFound && (
                        <section className="py-10">
                            <h1 className="font-display text-4xl leading-tight">
                                Meta não encontrada
                            </h1>
                            <p className="mt-3 text-lg text-paper/80">
                                Ela pode ter sido excluída.
                            </p>
                        </section>
                    )}
                    {error && !notFound && <LoadError error={error} />}
                    {goal.data && contributions.data && !notFound && (
                        <>
                            <GoalHeader goal={goal.data} onAction={openDialog} />
                            <History contributions={contributions.data} />
                        </>
                    )}
                    <Notice message={notice} />
                </main>
            </div>

            {goal.data && dialog === "contribute" && (
                <ContributionDialog goal={goal.data} onClose={closeDialog} onDone={finishDialog} />
            )}
            {goal.data && dialog === "edit" && (
                <GoalFormDialog goal={goal.data} onClose={closeDialog} onDone={finishDialog} />
            )}
            {goal.data && dialog === "delete" && (
                <DeleteGoalDialog
                    goal={goal.data}
                    onClose={closeDialog}
                    onDone={(message) =>
                        navigate("/inicio", { replace: true, state: { notice: message } })
                    }
                />
            )}
        </div>
    );
}

interface GoalHeaderProps {
    goal: Goal;
    onAction: (action: "contribute" | "edit" | "delete") => void;
}

function GoalHeader({ goal, onAction }: GoalHeaderProps) {
    const remaining = goal.target - goal.saved;

    return (
        <section className="grid items-center gap-10 pt-4 md:grid-cols-[minmax(0,1fr)_auto]">
            <div>
                <h1 className="font-display text-5xl leading-[1.05] text-balance wrap-break-word lg:text-7xl">
                    {goal.name}
                </h1>
                <p className="mt-3 text-lg text-paper/80">{formatDeadline(goal.deadline)}</p>

                <p className="mt-8">
                    <span className="font-display text-4xl">{formatMoney(goal.saved)}</span>{" "}
                    <span className="text-lg text-paper/80">de {formatMoney(goal.target)}</span>
                </p>
                <p className="mt-1 text-lg text-green-line">
                    {remaining > 0 ? `Faltam ${formatMoney(remaining)}` : "Meta alcançada"}
                </p>

                <div className="mt-8 flex flex-wrap gap-3">
                    <button
                        type="button"
                        onClick={() => onAction("contribute")}
                        className={`${primaryButton} max-sm:w-full`}
                    >
                        Registrar aporte
                    </button>
                    <button
                        type="button"
                        onClick={() => onAction("edit")}
                        className={`${secondaryButton} max-sm:flex-1`}
                    >
                        Editar
                    </button>
                    <button
                        type="button"
                        onClick={() => onAction("delete")}
                        className="min-h-13 px-5 font-medium text-paper/80 transition-colors hover:text-alert max-sm:flex-1"
                    >
                        Excluir
                    </button>
                </div>
            </div>
            <ProgressSeal progress={percent(goal.saved, goal.target)} label="da meta" />
        </section>
    );
}

function History({ contributions }: { contributions: Contribution[] }) {
    return (
        <section aria-labelledby="historico" className="mt-14">
            <h2 id="historico" className="pb-7 font-display text-4xl">
                Histórico de aportes
            </h2>
            {contributions.length === 0 ? (
                <p className="border-t border-paper/20 py-8 text-lg text-paper/80">
                    Nenhum aporte ainda. O primeiro que você registrar aparece aqui.
                </p>
            ) : (
                <ul>
                    {contributions.map(({ id, amount, createdAt }) => (
                        <li
                            key={id}
                            className="flex flex-wrap items-baseline justify-between gap-x-6 border-t border-paper/20 py-5"
                        >
                            <time dateTime={createdAt} className="text-paper/80">
                                {date.format(new Date(createdAt))}
                            </time>
                            <span className="text-lg font-medium">{formatMoney(amount)}</span>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
