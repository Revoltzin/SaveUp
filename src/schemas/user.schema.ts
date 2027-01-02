import { z } from "zod";
import { userName } from "./auth.schema";

export const updateMeSchema = z.object({ name: userName, weeklySummary: z.boolean() }).partial();

export const unsubscribeQuerySchema = z.object({ token: z.string().min(1) });
