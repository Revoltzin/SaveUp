import { z } from "zod";

function isTimeZone(value: string) {
    try {
        new Intl.DateTimeFormat("en-US", { timeZone: value });
        return true;
    } catch {
        return false;
    }
}

export const streakQuerySchema = z.object({
    timeZone: z.string().refine(isTimeZone, "Invalid time zone").default("America/Sao_Paulo"),
});
