import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { formatDay, today } from "../lib/dates";
import { MAX_DESCRIPTION } from "../lib/limits";
import { formatMoney } from "../lib/money";
import {
    createCategory,
    deleteTransaction,
    saveTransaction,
    type Category,
    type Transaction,
    type TransactionInput,
    type TransactionType,
} from "../lib/transactions";
import { Dialog } from "./Dialog";
import { ConfirmDeleteDialog, DialogFooter, type DialogActions } from "./dialogParts";
import { MoneyField } from "./MoneyField";
import { SelectField } from "./SelectField";
import { TextField } from "./TextField";

const NEW_CATEGORY = "new";

const TYPES: { value: TransactionType; label: string }[] = [
    { value: "EXPENSE", label: "Despesa" },
    { value: "INCOME", label: "Receita" },
];

interface TransactionFormDialogProps {
    /** Sem ela, cria um lançamento novo. */
    transaction?: Transaction;
    categories: Category[];
    onClose: () => void;
    /** `day` permite mostrar o mês em que o lançamento ficou. */
    onDone: (message: string, day: string) => void;
    onDelete?: () => void;
}

interface FormErrors {
    amount?: string | undefined;
    category?: string | undefined;
    newCategory?: string | undefined;
    day?: string | undefined;
}

export function TransactionFormDialog({
    transaction,
    categories,
    onClose,
    onDone,
    onDelete,
}: TransactionFormDialogProps) {
    const queryClient = useQueryClient();
    const [type, setType] = useState<TransactionType>(transaction?.type ?? "EXPENSE");
    const [amount, setAmount] = useState(transaction?.amount ?? 0);
    const [categoryId, setCategoryId] = useState(transaction?.categoryId ?? "");
    const [newCategory, setNewCategory] = useState("");
    const [description, setDescription] = useState(transaction?.description ?? "");
    const [day, setDay] = useState(transaction?.day ?? today());
    const [errors, setErrors] = useState<FormErrors>({});

    const options = categories.filter(
        (category) =>
            category.type === type ||
            (type === transaction?.type && category.id === transaction.categoryId),
    );

    const mutation = useMutation({
        mutationFn: async (input: TransactionInput) => {
            let id: string;
            if ("id" in input.category) {
                id = input.category.id;
            } else {
                const created = await createCategory({ name: input.category.name, type });
                // Se salvar o lançamento falhar, tentar de novo não cria a categoria outra vez.
                queryClient.setQueryData<Category[]>(["categories"], (current = []) =>
                    [...current, created].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
                );
                setCategoryId(created.id);
                setNewCategory("");
                id = created.id;
            }
            await saveTransaction(transaction?.id, input, id);
        },
        onSuccess: async (_result, input) => {
            await queryClient.invalidateQueries({ queryKey: ["transactions"] });
            const kind = input.type === "INCOME" ? "Receita" : "Despesa";
            onDone(
                transaction
                    ? "Alterações salvas."
                    : `${kind} de ${formatMoney(input.amount)} registrada.`,
                input.day,
            );
        },
    });

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (mutation.isPending) return;

        const creating = categoryId === NEW_CATEGORY;
        const name = newCategory.trim();
        // Digitar o nome de uma categoria que já existe usa a existente.
        const existing = options.find(
            (option) => option.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
        );
        const found: FormErrors = {
            ...(!amount && { amount: "Informe o valor." }),
            ...(!categoryId && { category: "Escolha uma categoria." }),
            ...(creating &&
                name.length < 2 && { newCategory: "Dê um nome com pelo menos 2 letras." }),
            ...((!day || !event.currentTarget.checkValidity()) && { day: "Confira a data." }),
        };
        setErrors(found);
        if (Object.keys(found).length > 0) return;

        mutation.mutate({
            type,
            amount,
            description: description.trim(),
            day,
            category: !creating ? { id: categoryId } : existing ? { id: existing.id } : { name },
        });
    }

    return (
        <Dialog title={transaction ? "Editar lançamento" : "Novo lançamento"} onClose={onClose}>
            <form onSubmit={submit} noValidate className="mt-6 flex flex-col gap-5">
                <fieldset className="grid grid-cols-2">
                    <legend className="sr-only">Tipo</legend>
                    {TYPES.map(({ value, label }) => (
                        <label
                            key={value}
                            className="flex h-13 cursor-pointer items-center justify-center border border-paper/45 font-medium transition-colors duration-200 not-first-of-type:border-l-0 hover:bg-green-mid has-checked:bg-green-line has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-paper"
                        >
                            <input
                                type="radio"
                                name="type"
                                value={value}
                                checked={type === value}
                                onChange={() => {
                                    setType(value);
                                    setCategoryId(
                                        value === transaction?.type ? transaction.categoryId : "",
                                    );
                                    setErrors({ ...errors, category: undefined });
                                }}
                                className="sr-only"
                            />
                            {label}
                        </label>
                    ))}
                </fieldset>
                <MoneyField
                    label="Valor"
                    cents={amount}
                    data-initial-focus
                    onChange={(cents) => {
                        setAmount(cents);
                        setErrors({ ...errors, amount: undefined });
                    }}
                    error={errors.amount}
                />
                <SelectField
                    label="Categoria"
                    value={categoryId}
                    onChange={(event) => {
                        setCategoryId(event.target.value);
                        setErrors({ ...errors, category: undefined, newCategory: undefined });
                    }}
                    error={errors.category}
                >
                    <option value="" disabled>
                        Escolha uma categoria
                    </option>
                    {options.map(({ id, name }) => (
                        <option key={id} value={id}>
                            {name}
                        </option>
                    ))}
                    <option value={NEW_CATEGORY}>Nova categoria…</option>
                </SelectField>
                {categoryId === NEW_CATEGORY && (
                    <TextField
                        label="Nome da nova categoria"
                        autoComplete="off"
                        autoFocus
                        value={newCategory}
                        onChange={(event) => {
                            setNewCategory(event.target.value);
                            setErrors({ ...errors, newCategory: undefined });
                        }}
                        error={errors.newCategory}
                    />
                )}
                <TextField
                    label="Data"
                    type="date"
                    min="2000-01-01"
                    max="2100-12-31"
                    value={day}
                    onChange={(event) => {
                        setDay(event.target.value);
                        setErrors({ ...errors, day: undefined });
                    }}
                    error={errors.day}
                />
                <TextField
                    label="Descrição (opcional)"
                    autoComplete="off"
                    maxLength={MAX_DESCRIPTION}
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                />
                <DialogFooter
                    error={mutation.error}
                    pending={mutation.isPending}
                    label={transaction ? "Salvar alterações" : "Registrar"}
                    pendingLabel="Salvando…"
                    onClose={onClose}
                />
                {onDelete && (
                    <button
                        type="button"
                        onClick={onDelete}
                        className="-my-2 self-center px-4 py-2 text-paper/75 transition-colors hover:text-alert"
                    >
                        Remover lançamento
                    </button>
                )}
            </form>
        </Dialog>
    );
}

interface DeleteTransactionDialogProps extends DialogActions {
    transaction: Transaction;
    title: string;
}

export function DeleteTransactionDialog({
    transaction,
    title,
    onClose,
    onDone,
}: DeleteTransactionDialogProps) {
    const queryClient = useQueryClient();
    const amount = formatMoney(transaction.amount);

    const mutation = useMutation({
        mutationFn: () => deleteTransaction(transaction.id),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ["transactions"] });
            onDone(`Lançamento de ${amount} removido.`);
        },
    });

    return (
        <ConfirmDeleteDialog
            title={`Remover “${title}”?`}
            description={`${amount}, ${formatDay(transaction.day).toLocaleLowerCase("pt-BR")}. Não dá para desfazer.`}
            label="Remover"
            pendingLabel="Removendo…"
            mutation={mutation}
            onClose={onClose}
        />
    );
}
