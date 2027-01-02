import { z } from "zod";
import { calendarDate, goalName, MAX_GOAL_AMOUNT, money } from "./common";

const fields = z.object({
    name: goalName,
    targetAmount: money(MAX_GOAL_AMOUNT),
    deadline: calendarDate,
});

export const createSavingsGoalSchema = fields.partial({ deadline: true });

export const updateSavingsGoalSchema = fields
    .extend({
        deadline: calendarDate.nullable(),
        status: z.enum(["ACTIVE", "COMPLETED", "ARCHIVED"]),
    })
    .partial();
