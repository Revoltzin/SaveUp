import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { AppHeader } from "../components/AppHeader";
import { primaryButton, secondaryButton } from "../components/buttonStyles";
import { LoadError, Notice } from "../components/feedback";
import {
    ContributionDialog,
    DeleteContributionDialog,
    DeleteGoalDialog,
    GoalFormDialog,
} from "../components/GoalDialogs";
import { Milestones } from "../components/Milestones";
import { ProgressSeal } from "../components/ProgressSeal";
import { ApiError } from "../lib/api";
import {
    formatDate,
    formatDeadline,
    getGoal,
    listContributions,
    percent,
    type Contribution,
    type Goal,
} from "../lib/goals";
import { milestonesOf } from "../lib/milestones";
import { formatMoney } from "../lib/money";

type DialogState = "contribute" | "edit" | "delete" | Contribution;

export function GoalDetail() {
    const navigate = useNavigate();
    const { id = "" } = useParams();
    const goal = useQuery({ queryKey: ["goals", id], queryFn: () => getGoal(id) });
    const contributions = useQuery({
        queryKey: ["goals", id, "contributions"],
        queryFn: () => listContributions(id),
    });

    const [dialog, setDialog] = useState<DialogState>();
    const [notice, setNotice] = useState("");

    const error = goal.error ?? contributions.error;
    const notFound = error instanceof ApiError && error.status === 404;

    const closeDialog = () => setDialog(undefined);
    const finishDialog = (message: string) => {
        closeDialog();
        setNotice(message);
    };
    const openDialog = (next: DialogState) => {
        setNotice("");
        setDialog(next);
    };

    return (
        <div className="min-h-svh bg-green-deep text-paper">
            <div className="mx-auto max-w-6xl px-6 pb-20 sm:px-10">
                <AppHeader />
                <Link
                    to="/inicio"
                    className="-ml-3 inline-block px-3 py-2 font-medium transition-colors hover:text-green-line"
                >
                    ← Suas metas
                </Link>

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
                            <Milestones
                                milestones={milestonesOf(goal.data.target, contributions.data)}
                            />
                            <History contributions={contributions.data} onRemove={openDialog} />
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
            {goal.data && typeof dialog === "object" && (
                <DeleteContributionDialog
                    goal={goal.data}
                    contribution={dialog}
                    onClose={closeDialog}
                    onDone={finishDialog}
                />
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

interface HistoryProps {
    contributions: Contribution[];
    onRemove: (contribution: Contribution) => void;
}

function History({ contributions, onRemove }: HistoryProps) {
    return (
        <section aria-labelledby="historico" className="mt-16">
            <h2 id="historico" className="pb-7 font-display text-4xl">
                Histórico de aportes
            </h2>
            {contributions.length === 0 ? (
                <p className="border-t border-paper/20 py-8 text-lg text-paper/80">
                    Nenhum aporte ainda. O primeiro que você registrar aparece aqui.
                </p>
            ) : (
                <ul>
                    {contributions.map((contribution) => (
                        <li
                            key={contribution.id}
                            className="flex items-center justify-between gap-x-6 border-t border-paper/20 py-3"
                        >
                            <time dateTime={contribution.createdAt} className="text-paper/80">
                                {formatDate(contribution.createdAt)}
                            </time>
                            <span className="ml-auto text-lg font-medium">
                                {formatMoney(contribution.amount)}
                            </span>
                            <button
                                type="button"
                                onClick={() => onRemove(contribution)}
                                aria-label={`Remover aporte de ${formatMoney(contribution.amount)}, ${formatDate(contribution.createdAt)}`}
                                className="-mr-3 px-3 py-2.5 text-paper/75 transition-colors hover:text-alert"
                            >
                                Remover
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
