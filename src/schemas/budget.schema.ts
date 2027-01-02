import { z } from "zod";
import { MAX_TRANSACTION_AMOUNT, money } from "./common";

export const setBudgetSchema = z.object({
    amount: money(MAX_TRANSACTION_AMOUNT),
});
