import { z } from "zod";
import { calendarDate, MAX_TRANSACTION_AMOUNT, money, transactionDescription } from "./common";

const fields = z.object({
    categoryId: z.string(),
    amount: money(MAX_TRANSACTION_AMOUNT),
    type: z.enum(["INCOME", "EXPENSE"]),
    description: transactionDescription,
    date: calendarDate,
});

export const createTransactionSchema = fields.partial({ description: true });

export const updateTransactionSchema = fields
    .extend({ description: transactionDescription.nullable() })
    .partial();

export const listTransactionsQuerySchema = z.object({
    month: z
        .string()
        .regex(/^(20\d{2}|2100)-(0[1-9]|1[0-2])$/, "Must be a month in YYYY-MM format")
        .optional(),
});
