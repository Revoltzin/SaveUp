import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { generalErrorMessage } from "../lib/api";
import {
    addContribution,
    createGoal,
    deleteContribution,
    deleteGoal,
    formatDate,
    updateGoal,
    type Contribution,
    type Goal,
    type GoalInput,
} from "../lib/goals";
import { formatMoney } from "../lib/money";
import { dangerButton, primaryButton, secondaryButton } from "./buttonStyles";
import { Dialog } from "./Dialog";
import { MoneyField } from "./MoneyField";
import { TextField } from "./TextField";

interface DialogActions {
    onClose: () => void;
    /** Recebe a confirmação que a página mostra. */
    onDone: (message: string) => void;
}

function tomorrow() {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    return new Intl.DateTimeFormat("en-CA").format(date);
}

/** Sem `goal`, cria uma meta nova; com ela, edita. */
export function GoalFormDialog({ goal, onClose, onDone }: DialogActions & { goal?: Goal }) {
    const queryClient = useQueryClient();
    const [name, setName] = useState(goal?.name ?? "");
    const [target, setTarget] = useState(goal?.target ?? 0);
    const [deadline, setDeadline] = useState(goal?.deadline ?? "");
    const [errors, setErrors] = useState<{ name?: string; target?: string; deadline?: string }>({});

    // Um prazo que já passou pode continuar como está ao editar o resto.
    const keptDeadline = deadline !== "" && deadline === goal?.deadline;

    const mutation = useMutation({
        mutationFn: (input: GoalInput) => (goal ? updateGoal(goal.id, input) : createGoal(input)),
        onSuccess: async (_goal, input) => {
            await queryClient.invalidateQueries({ queryKey: ["goals"] });
            onDone(goal ? "Alterações salvas." : `Meta “${input.name}” criada.`);
        },
    });

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (mutation.isPending) return;

        const invalidDate =
            !event.currentTarget.checkValidity() ||
            (deadline !== "" && !keptDeadline && deadline < tomorrow());
        const found = {
            ...(name.trim().length < 2 && { name: "Dê um nome com pelo menos 2 letras." }),
            ...(!target && { target: "Informe quanto você quer guardar." }),
            ...(invalidDate && { deadline: "Escolha uma data a partir de amanhã." }),
        };
        setErrors(found);
        if (Object.keys(found).length === 0) {
            mutation.mutate({ name: name.trim(), target, deadline });
        }
    }

    return (
        <Dialog title={goal ? "Editar meta" : "Nova meta"} onClose={onClose}>
            <form onSubmit={submit} noValidate className="mt-6 flex flex-col gap-5">
                <TextField
                    label="Nome da meta"
                    placeholder="Viagem, reserva, casa"
                    autoComplete="off"
                    autoFocus
                    value={name}
                    onChange={(event) => {
                        setName(event.target.value);
                        setErrors({ ...errors, name: undefined });
                    }}
                    error={errors.name}
                />
                <MoneyField
                    label="Quanto você quer guardar"
                    cents={target}
                    onChange={(cents) => {
                        setTarget(cents);
                        setErrors({ ...errors, target: undefined });
                    }}
                    error={errors.target}
                />
                <TextField
                    label="Prazo (opcional)"
                    type="date"
                    min={keptDeadline ? undefined : tomorrow()}
                    value={deadline}
                    onChange={(event) => {
                        setDeadline(event.target.value);
                        setErrors({ ...errors, deadline: undefined });
                    }}
                    error={errors.deadline}
                />
                <DialogFooter
                    error={mutation.error}
                    pending={mutation.isPending}
                    label={goal ? "Salvar alterações" : "Criar meta"}
                    pendingLabel={goal ? "Salvando…" : "Criando…"}
                    onClose={onClose}
                />
            </form>
        </Dialog>
    );
}

export function ContributionDialog({ goal, onClose, onDone }: DialogActions & { goal: Goal }) {
    const queryClient = useQueryClient();
    const [amount, setAmount] = useState(0);
    const [error, setError] = useState<string>();
    const remaining = goal.target - goal.saved;

    const mutation = useMutation({
        mutationFn: addContribution,
        onSuccess: async (_contribution, input) => {
            await queryClient.invalidateQueries({ queryKey: ["goals"] });
            onDone(`Aporte de ${formatMoney(input.amount)} registrado em “${goal.name}”.`);
        },
    });

    function submit(event: FormEvent) {
        event.preventDefault();
        if (mutation.isPending) return;
        if (!amount) return setError("Informe o valor do aporte.");
        mutation.mutate({ goalId: goal.id, amount });
    }

    return (
        <Dialog
            title={goal.name}
            description={
                remaining > 0
                    ? `Faltam ${formatMoney(remaining)} para alcançar esta meta.`
                    : "Você já alcançou esta meta e pode continuar guardando."
            }
            onClose={onClose}
        >
            <form onSubmit={submit} noValidate className="mt-6 flex flex-col gap-5">
                <MoneyField
                    label="Valor do aporte"
                    cents={amount}
                    autoFocus
                    onChange={(cents) => {
                        setAmount(cents);
                        setError(undefined);
                    }}
                    error={error}
                />
                <DialogFooter
                    error={mutation.error}
                    pending={mutation.isPending}
                    label="Registrar aporte"
                    pendingLabel="Registrando…"
                    onClose={onClose}
                />
            </form>
        </Dialog>
    );
}

export function DeleteGoalDialog({ goal, onClose, onDone }: DialogActions & { goal: Goal }) {
    const queryClient = useQueryClient();

    const mutation = useMutation({
        mutationFn: () => deleteGoal(goal.id),
        onSuccess: () => {
            onDone(`Meta “${goal.name}” excluída.`);
            queryClient.removeQueries({ queryKey: ["goals", goal.id] });
            return queryClient.invalidateQueries({ queryKey: ["goals"], exact: true });
        },
    });

    return (
        <ConfirmDeleteDialog
            title={`Excluir “${goal.name}”?`}
            description={
                goal.saved > 0
                    ? `O histórico de ${formatMoney(goal.saved)} em aportes também será apagado. Não dá para desfazer.`
                    : "Não dá para desfazer."
            }
            label="Excluir meta"
            pendingLabel="Excluindo…"
            mutation={mutation}
            onClose={onClose}
        />
    );
}

interface DeleteContributionDialogProps extends DialogActions {
    goal: Goal;
    contribution: Contribution;
}

export function DeleteContributionDialog({
    goal,
    contribution,
    onClose,
    onDone,
}: DeleteContributionDialogProps) {
    const queryClient = useQueryClient();
    const amount = formatMoney(contribution.amount);

    const mutation = useMutation({
        mutationFn: () => deleteContribution(goal.id, contribution.id),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ["goals"] });
            onDone(`Aporte de ${amount} removido.`);
        },
    });

    return (
        <ConfirmDeleteDialog
            title={`Remover o aporte de ${amount}?`}
            description={`Registrado em ${formatDate(contribution.createdAt)}. O valor sai do total de “${goal.name}”.`}
            label="Remover aporte"
            pendingLabel="Removendo…"
            mutation={mutation}
            onClose={onClose}
        />
    );
}

interface ConfirmDeleteDialogProps {
    title: string;
    description: string;
    label: string;
    pendingLabel: string;
    mutation: UseMutationResult<unknown, Error, void>;
    onClose: () => void;
}

function ConfirmDeleteDialog({
    title,
    description,
    label,
    pendingLabel,
    mutation,
    onClose,
}: ConfirmDeleteDialogProps) {
    function submit(event: FormEvent) {
        event.preventDefault();
        if (!mutation.isPending) mutation.mutate();
    }

    return (
        <Dialog title={title} description={description} onClose={onClose}>
            <form onSubmit={submit} className="mt-6 flex flex-col gap-5">
                <DialogFooter
                    danger
                    error={mutation.error}
                    pending={mutation.isPending}
                    label={label}
                    pendingLabel={pendingLabel}
                    onClose={onClose}
                />
            </form>
        </Dialog>
    );
}

interface DialogFooterProps {
    danger?: boolean;
    error: unknown;
    pending: boolean;
    label: string;
    pendingLabel: string;
    onClose: () => void;
}

function DialogFooter({ danger, error, pending, label, pendingLabel, onClose }: DialogFooterProps) {
    return (
        <>
            {error != null && (
                <p role="alert" className="text-sm leading-relaxed text-alert">
                    {generalErrorMessage(error)}
                </p>
            )}
            <div className="mt-2 flex flex-col gap-3 sm:flex-row-reverse">
                <button
                    type="submit"
                    disabled={pending}
                    className={`${danger ? dangerButton : primaryButton} flex-1`}
                >
                    {pending ? pendingLabel : label}
                </button>
                <button
                    type="button"
                    data-initial-focus={danger}
                    onClick={onClose}
                    className={secondaryButton}
                >
                    Cancelar
                </button>
            </div>
        </>
    );
}
