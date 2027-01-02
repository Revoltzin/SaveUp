import { z } from "zod";

export const updateMeSchema = z.object({ weeklySummary: z.boolean() });

export const unsubscribeQuerySchema = z.object({ token: z.string().min(1) });
