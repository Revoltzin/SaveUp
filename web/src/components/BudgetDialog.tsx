import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { removeBudget, saveBudget } from "../lib/budgets";
import { formatMoney } from "../lib/money";
import { Dialog } from "./Dialog";
import { DialogFooter, type DialogActions } from "./dialogParts";
import { MoneyField } from "./MoneyField";

interface BudgetDialogProps extends DialogActions {
    categoryId: string;
    name: string;
    spent: number;
    /** Sem ele, a categoria ainda não tem limite. */
    limit: number | undefined;
}

export function BudgetDialog({
    categoryId,
    name,
    spent,
    limit,
    onClose,
    onDone,
}: BudgetDialogProps) {
    const queryClient = useQueryClient();
    const [amount, setAmount] = useState(limit ?? 0);
    const [error, setError] = useState<string>();

    const mutation = useMutation({
        /** `null` remove o limite. */
        mutationFn: (next: number | null) =>
            next === null ? removeBudget(categoryId) : saveBudget(categoryId, next),
        onSuccess: async (_result, next) => {
            await queryClient.invalidateQueries({ queryKey: ["budgets"] });
            onDone(
                next === null
                    ? `${name} ficou sem limite.`
                    : `Limite de ${name}: ${formatMoney(next)} por mês.`,
            );
        },
    });

    function submit(event: FormEvent) {
        event.preventDefault();
        if (mutation.isPending) return;
        if (!amount) return setError("Informe o limite.");
        mutation.mutate(amount);
    }

    return (
        <Dialog
            title={name}
            description={
                spent > 0
                    ? `Você já gastou ${formatMoney(spent)} neste mês.`
                    : "Você ainda não gastou nada aqui neste mês."
            }
            onClose={onClose}
        >
            <form onSubmit={submit} noValidate className="mt-6 flex flex-col gap-5">
                <MoneyField
                    label="Limite por mês"
                    cents={amount}
                    data-initial-focus
                    onChange={(cents) => {
                        setAmount(cents);
                        setError(undefined);
                    }}
                    error={error}
                />
                <DialogFooter
                    error={mutation.error}
                    pending={mutation.isPending}
                    label="Salvar limite"
                    pendingLabel="Salvando…"
                    onClose={onClose}
                />
                {limit !== undefined && (
                    <button
                        type="button"
                        disabled={mutation.isPending}
                        onClick={() => mutation.mutate(null)}
                        className="-my-2 self-center px-4 py-2 text-paper/75 transition-colors hover:text-alert"
                    >
                        Remover limite
                    </button>
                )}
            </form>
        </Dialog>
    );
}
