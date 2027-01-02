import { z } from "zod";
import { userName } from "./auth.schema";

export const updateMeSchema = z.object({ name: userName, weeklySummary: z.boolean() }).partial();

/** Senha ou, em contas só do Google, o e-mail. */
export const deleteMeSchema = z.object({
    password: z.string().optional(),
    email: z.string().trim().toLowerCase().optional(),
});

export const unsubscribeQuerySchema = z.object({ token: z.string().min(1) });
