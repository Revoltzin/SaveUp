import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router";

import { AppHeader } from "../components/AppHeader";
import { primaryButton } from "../components/buttonStyles";
import { LoadError, Notice } from "../components/feedback";
import { SpendingByCategory } from "../components/SpendingByCategory";
import { DeleteTransactionDialog, TransactionFormDialog } from "../components/TransactionDialogs";
import { formatDay, formatMonth, shiftMonth, today } from "../lib/dates";
import { formatMoney } from "../lib/money";
import {
    listCategories,
    listTransactions,
    spendingByCategory,
    type Transaction,
    type TransactionType,
} from "../lib/transactions";

type DialogState = "create" | { action: "edit" | "delete"; transaction: Transaction };

export function Transactions() {
    const transactions = useQuery({ queryKey: ["transactions"], queryFn: listTransactions });
    const categories = useQuery({ queryKey: ["categories"], queryFn: listCategories });

    const [params, setParams] = useSearchParams();
    const requested = params.get("mes") ?? "";
    const month = /^20\d{2}-(0[1-9]|1[0-2])$/.test(requested) ? requested : today().slice(0, 7);
    const showMonth = (next: string) => setParams({ mes: next }, { replace: true });

    const [dialog, setDialog] = useState<DialogState>();
    const [notice, setNotice] = useState("");

    const names = new Map(categories.data?.map(({ id, name }) => [id, name]));
    const titleOf = (transaction: Transaction) =>
        transaction.description || (names.get(transaction.categoryId) ?? "Lançamento");

    const error = transactions.error ?? categories.error;
    const closeDialog = () => setDialog(undefined);
    const openDialog = (next: DialogState) => {
        setNotice("");
        setDialog(next);
    };
    const finishDialog = (message: string) => {
        closeDialog();
        setNotice(message);
    };

    const inMonth = transactions.data?.filter(({ day }) => day.startsWith(month)) ?? [];
    const spending = spendingByCategory(inMonth, names);

    return (
        <div className="min-h-svh bg-green-deep text-paper">
            <div className="mx-auto max-w-6xl px-6 pb-20 sm:px-10">
                <AppHeader />

                <main>
                    {error && <LoadError error={error} />}
                    {transactions.data && categories.data && (
                        <>
                            <MonthSummary
                                month={month}
                                transactions={inMonth}
                                onMonthChange={(next) => {
                                    setNotice("");
                                    showMonth(next);
                                }}
                                onCreate={() => openDialog("create")}
                            />
                            {spending.length > 0 && (
                                <SpendingByCategory key={month} spending={spending} />
                            )}
                            <section aria-labelledby="lancamentos" className="mt-16">
                                <h2 id="lancamentos" className="pb-7 font-display text-4xl">
                                    Lançamentos
                                </h2>
                                {inMonth.length === 0 ? (
                                    <p className="border-t border-paper/20 py-8 text-lg text-paper/80">
                                        {transactions.data.length === 0
                                            ? "Registre o que você ganha e gasta para ver aqui como o mês está indo."
                                            : "Nenhum lançamento neste mês."}
                                    </p>
                                ) : (
                                    <DayList
                                        transactions={inMonth}
                                        titleOf={titleOf}
                                        categoryOf={({ categoryId }) => names.get(categoryId)}
                                        onEdit={(transaction) =>
                                            openDialog({ action: "edit", transaction })
                                        }
                                    />
                                )}
                            </section>
                        </>
                    )}
                    <Notice message={notice} />
                </main>
            </div>

            {categories.data && dialog === "create" && (
                <TransactionFormDialog
                    categories={categories.data}
                    onClose={closeDialog}
                    onDone={(message, day) => {
                        finishDialog(message);
                        showMonth(day.slice(0, 7));
                    }}
                />
            )}
            {categories.data && typeof dialog === "object" && dialog.action === "edit" && (
                <TransactionFormDialog
                    transaction={dialog.transaction}
                    categories={categories.data}
                    onClose={closeDialog}
                    onDone={(message, day) => {
                        finishDialog(message);
                        showMonth(day.slice(0, 7));
                    }}
                    onDelete={() => setDialog({ ...dialog, action: "delete" })}
                />
            )}
            {typeof dialog === "object" && dialog.action === "delete" && (
                <DeleteTransactionDialog
                    transaction={dialog.transaction}
                    title={titleOf(dialog.transaction)}
                    onClose={closeDialog}
                    onDone={finishDialog}
                />
            )}
        </div>
    );
}

function sumOf(transactions: Transaction[], type: TransactionType) {
    return transactions.reduce((sum, item) => (item.type === type ? sum + item.amount : sum), 0);
}

interface MonthSummaryProps {
    month: string;
    transactions: Transaction[];
    onMonthChange: (month: string) => void;
    onCreate: () => void;
}

function MonthSummary({ month, transactions, onMonthChange, onCreate }: MonthSummaryProps) {
    const income = sumOf(transactions, "INCOME");
    const expense = sumOf(transactions, "EXPENSE");
    const balance = formatMoney(income - expense);
    const balanceSize =
        balance.length > 12
            ? "text-4xl sm:text-5xl xl:text-7xl"
            : "text-5xl sm:text-7xl lg:text-8xl";

    return (
        <section className="pt-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="-ml-4 flex items-center">
                    <MonthButton
                        label="Mês anterior"
                        onClick={() => onMonthChange(shiftMonth(month, -1))}
                    >
                        ←
                    </MonthButton>
                    <h1 aria-live="polite" className="min-w-48 text-center text-lg font-medium">
                        {formatMonth(month)}
                    </h1>
                    <MonthButton
                        label="Próximo mês"
                        onClick={() => onMonthChange(shiftMonth(month, 1))}
                    >
                        →
                    </MonthButton>
                </div>
                <button type="button" onClick={onCreate} className={primaryButton}>
                    Novo lançamento
                </button>
            </div>

            <div className="mt-8 grid gap-10 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
                <div>
                    <p className="text-lg text-paper/80">Saldo do mês</p>
                    <p className={`mt-2 font-display leading-none ${balanceSize}`}>{balance}</p>
                </div>
                <dl className="flex flex-wrap gap-x-12 gap-y-5">
                    <div>
                        <dt className="text-paper/80">Receitas</dt>
                        <dd className="mt-1 font-display text-3xl text-green-line">
                            {formatMoney(income)}
                        </dd>
                    </div>
                    <div>
                        <dt className="text-paper/80">Despesas</dt>
                        <dd className="mt-1 font-display text-3xl">{formatMoney(expense)}</dd>
                    </div>
                </dl>
            </div>
        </section>
    );
}

interface MonthButtonProps {
    label: string;
    onClick: () => void;
    children: string;
}

function MonthButton({ label, onClick, children }: MonthButtonProps) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-label={label}
            className="size-12 text-xl transition-colors hover:text-green-line"
        >
            {children}
        </button>
    );
}

interface DayListProps {
    transactions: Transaction[];
    titleOf: (transaction: Transaction) => string;
    categoryOf: (transaction: Transaction) => string | undefined;
    onEdit: (transaction: Transaction) => void;
}

function DayList({ transactions, titleOf, categoryOf, onEdit }: DayListProps) {
    const days = [...new Set(transactions.map(({ day }) => day))];

    return days.map((day) => (
        <section
            key={day}
            className="grid border-t border-paper/20 py-4 md:grid-cols-[16rem_minmax(0,1fr)] md:gap-x-12"
        >
            <h3 className="py-3 text-paper/75">{formatDay(day)}</h3>
            <ul>
                {transactions
                    .filter((transaction) => transaction.day === day)
                    .map((transaction) => {
                        const title = titleOf(transaction);
                        const category = categoryOf(transaction);
                        const isIncome = transaction.type === "INCOME";
                        return (
                            <li key={transaction.id}>
                                <button
                                    type="button"
                                    onClick={() => onEdit(transaction)}
                                    className="group flex w-full items-baseline justify-between gap-6 py-3 text-left"
                                >
                                    <span className="min-w-0">
                                        <span className="block text-lg font-medium wrap-break-word transition-colors group-hover:text-green-line">
                                            {title}
                                        </span>
                                        {category && category !== title && (
                                            <span className="block text-paper/75">{category}</span>
                                        )}
                                        <span className="sr-only">Editar</span>
                                    </span>
                                    <span
                                        className={`shrink-0 text-lg font-medium ${isIncome ? "text-green-line" : ""}`}
                                    >
                                        {isIncome ? "+" : "−"} {formatMoney(transaction.amount)}
                                    </span>
                                </button>
                            </li>
                        );
                    })}
            </ul>
        </section>
    ));
}
