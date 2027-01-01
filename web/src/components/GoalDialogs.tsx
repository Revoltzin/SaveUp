import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { generalErrorMessage } from "../lib/api";
import { addContribution, createGoal, type Goal } from "../lib/goals";
import { formatMoney } from "../lib/money";
import { primaryButton, secondaryButton } from "./buttonStyles";
import { Dialog } from "./Dialog";
import { MoneyField } from "./MoneyField";
import { TextField } from "./TextField";

interface DialogActions {
    onClose: () => void;
    /** Recebe a confirmação que o painel mostra. */
    onDone: (message: string) => void;
}

function tomorrow() {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    return new Intl.DateTimeFormat("en-CA").format(date);
}

export function CreateGoalDialog({ onClose, onDone }: DialogActions) {
    const queryClient = useQueryClient();
    const [name, setName] = useState("");
    const [target, setTarget] = useState(0);
    const [deadline, setDeadline] = useState("");
    const [errors, setErrors] = useState<{ name?: string; target?: string; deadline?: string }>({});

    const mutation = useMutation({
        mutationFn: createGoal,
        onSuccess: async (_goal, input) => {
            await queryClient.invalidateQueries({ queryKey: ["goals"] });
            onDone(`Meta “${input.name}” criada.`);
        },
    });

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (mutation.isPending) return;

        const invalidDate =
            !event.currentTarget.checkValidity() || (deadline !== "" && deadline < tomorrow());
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
        <Dialog title="Nova meta" onClose={onClose}>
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
                    min={tomorrow()}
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
                    label="Criar meta"
                    pendingLabel="Criando…"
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

interface DialogFooterProps {
    error: unknown;
    pending: boolean;
    label: string;
    pendingLabel: string;
    onClose: () => void;
}

function DialogFooter({ error, pending, label, pendingLabel, onClose }: DialogFooterProps) {
    return (
        <>
            {error != null && (
                <p role="alert" className="text-sm leading-relaxed text-alert">
                    {generalErrorMessage(error)}
                </p>
            )}
            <div className="mt-2 flex flex-col gap-3 sm:flex-row-reverse">
                <button type="submit" disabled={pending} className={`${primaryButton} flex-1`}>
                    {pending ? pendingLabel : label}
                </button>
                <button type="button" onClick={onClose} className={secondaryButton}>
                    Cancelar
                </button>
            </div>
        </>
    );
}
