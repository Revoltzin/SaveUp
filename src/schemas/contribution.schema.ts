import { z } from "zod";
import { MAX_GOAL_AMOUNT, money } from "./common";

export const createContributionSchema = z.object({
    amount: money(MAX_GOAL_AMOUNT),
});
