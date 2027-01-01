import { z } from "zod";

// Limites da coluna Decimal(12, 2).
export const setBudgetSchema = z.object({
    amount: z.number().min(0.01).max(9_999_999_999.99),
});
