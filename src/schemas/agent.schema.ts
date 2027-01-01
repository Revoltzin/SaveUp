import { z } from "zod";

export const chatSchema = z.object({
    message: z.string().trim().min(1).max(4000),
    history: z
        .array(
            z.object({
                role: z.enum(["user", "assistant"]),
                content: z.string().trim().min(1).max(20_000),
            }),
        )
        .max(40)
        .refine((history) => history.length === 0 || history[0]?.role === "user", {
            message: "History must start with a user message",
        })
        .default([]),
});
