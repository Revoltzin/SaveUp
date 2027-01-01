import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";

import { primaryButton } from "../components/buttonStyles";
import { ContributionDialog, GoalFormDialog } from "../components/GoalDialogs";
import { GoalRow } from "../components/GoalRow";
import { LoadError, Notice } from "../components/feedback";
import { ProgressSeal } from "../components/ProgressSeal";
import { Rosette } from "../components/Rosette";
import { getCurrentUser, logoutUser } from "../lib/auth";
import { listGoals, percent, type Goal } from "../lib/goals";
import { formatMoney } from "../lib/money";

export function Dashboard() {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const user = useQuery({ queryKey: ["me"], queryFn: getCurrentUser });
    const goals = useQuery({ queryKey: ["goals"], queryFn: listGoals });

    const [dialog, setDialog] = useState<"create" | Goal>();
    // Confirmação vinda de outra página, como a exclusão de uma meta.
    const incomingNotice: string | undefined = useLocation().state?.notice;
    const [notice, setNotice] = useState(incomingNotice ?? "");

    useEffect(() => {
        // Sai do histórico para não reaparecer ao recarregar.
        if (incomingNotice) navigate(".", { replace: true, state: null });
    }, [incomingNotice, navigate]);

    const logout = useMutation({
        mutationFn: logoutUser,
        onSuccess: () => {
            navigate("/", { replace: true });
            queryClient.clear();
        },
    });

    const error = user.error ?? goals.error ?? logout.error;
    const closeDialog = () => setDialog(undefined);
    const finishDialog = (message: string) => {
        closeDialog();
        setNotice(message);
    };
    const openDialog = (next: "create" | Goal) => {
        setNotice("");
        setDialog(next);
    };

    return (
        <div className="min-h-svh bg-green-deep text-paper">
            <div className="mx-auto max-w-6xl px-6 pb-20 sm:px-10">
                <header className="flex items-center justify-between gap-6 py-6">
                    <p className="min-w-0 truncate text-paper/80">
                        {user.data && `Olá, ${user.data.name}`}
                    </p>
                    <button
                        type="button"
                        onClick={() => logout.mutate()}
                        disabled={logout.isPending}
                        className="-mr-3 px-3 py-2 font-medium transition-colors hover:text-green-line"
                    >
                        Sair
                    </button>
                </header>

                <main>
                    {error && <LoadError error={error} />}
                    {goals.data?.length === 0 && <NoGoals onCreate={() => openDialog("create")} />}
                    {goals.data && goals.data.length > 0 && (
                        <>
                            <Summary goals={goals.data} />
                            <section aria-labelledby="metas" className="mt-14">
                                <div className="flex flex-wrap items-center justify-between gap-4 pb-7">
                                    <h2 id="metas" className="font-display text-4xl">
                                        Suas metas
                                    </h2>
                                    <button
                                        type="button"
                                        onClick={() => openDialog("create")}
                                        className={primaryButton}
                                    >
                                        Nova meta
                                    </button>
                                </div>
                                <ul>
                                    {goals.data.map((goal) => (
                                        <GoalRow
                                            key={goal.id}
                                            goal={goal}
                                            onContribute={() => openDialog(goal)}
                                        />
                                    ))}
                                </ul>
                            </section>
                        </>
                    )}
                    <Notice message={notice} />
                </main>
            </div>

            {dialog === "create" && <GoalFormDialog onClose={closeDialog} onDone={finishDialog} />}
            {typeof dialog === "object" && (
                <ContributionDialog goal={dialog} onClose={closeDialog} onDone={finishDialog} />
            )}
        </div>
    );
}

function Summary({ goals }: { goals: Goal[] }) {
    const saved = goals.reduce((sum, goal) => sum + goal.saved, 0);
    const target = goals.reduce((sum, goal) => sum + goal.target, 0);
    // O que passa de uma meta não adianta as outras.
    const counted = goals.reduce((sum, goal) => sum + Math.min(goal.saved, goal.target), 0);
    const progress = percent(counted, target);
    const total = formatMoney(saved);
    // A partir de milhões, a letra diminui para o valor caber em uma linha.
    const totalSize =
        total.length > 12 ? "text-4xl sm:text-5xl xl:text-7xl" : "text-5xl sm:text-7xl lg:text-8xl";

    return (
        <section className="grid items-center gap-10 pt-4 md:grid-cols-[minmax(0,1fr)_auto]">
            <div>
                <h1 className="text-lg text-paper/80">Total guardado</h1>
                <p className={`mt-2 font-display leading-none ${totalSize}`}>{total}</p>
                <p className="mt-5 text-lg text-paper/80">
                    {goals.length === 1
                        ? `Sua meta é chegar a ${formatMoney(target)}.`
                        : `Suas ${goals.length} metas somam ${formatMoney(target)}.`}
                </p>
            </div>
            <ProgressSeal progress={progress} label="do total das metas" />
        </section>
    );
}

function NoGoals({ onCreate }: { onCreate: () => void }) {
    return (
        <section className="flex flex-col items-center py-8 text-center">
            <Rosette className="size-64 text-green-line sm:size-80" />
            <h1 className="mt-8 font-display text-4xl leading-tight text-balance sm:text-5xl">
                O que você quer conquistar?
            </h1>
            <p className="mt-4 max-w-md text-lg leading-relaxed text-paper/80">
                Crie sua primeira meta com um nome e um valor. Depois, registre cada quantia que
                guardar.
            </p>
            <button type="button" onClick={onCreate} className={`${primaryButton} mt-8`}>
                Criar primeira meta
            </button>
        </section>
    );
}
