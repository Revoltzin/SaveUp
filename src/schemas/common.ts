import { z } from "zod";
import { startOfDay } from "../utils/date";

// Maiores valores das colunas Decimal(10, 2) e Decimal(12, 2).
export const MAX_GOAL_AMOUNT = 99_999_999.99;
export const MAX_TRANSACTION_AMOUNT = 9_999_999_999.99;

// Os campos do site usam os mesmos limites (web/src/lib/limits.ts).
const MAX_GOAL_NAME = 80;
const MAX_DESCRIPTION = 120;

/**
 * Valor em reais, de um centavo até `max`. Um número com até duas casas é sempre igual ao seu
 * centavo inteiro dividido por 100, então a comparação não sofre com 1000.05 * 100 = 100004.99….
 */
export function money(max: number) {
    return z
        .number()
        .min(0.01, "Must be at least 0.01")
        .max(max, `Must be at most ${max.toFixed(2)}`)
        .refine((value) => Math.round(value * 100) / 100 === value, {
            message: "Must have at most 2 decimal places",
        });
}

export const goalName = z.string().trim().min(2).max(MAX_GOAL_NAME);
export const transactionDescription = z.string().trim().max(MAX_DESCRIPTION);

/** Dia AAAA-MM-DD que existe no calendário e está em um intervalo plausível. */
export const isoDay = z.iso
    .date("Must be an existing date in YYYY-MM-DD format")
    .refine((day) => day >= "2000-01-01" && day <= "2100-12-31", {
        message: "Must be between 2000-01-01 and 2100-12-31",
    });

/** Aceita também data com horário, da qual só o dia escrito importa. */
export const calendarDate = z
    .union([z.iso.date(), z.iso.datetime({ offset: true })], {
        error: "Must be an existing date in YYYY-MM-DD format",
    })
    .transform((value) => value.slice(0, 10))
    .pipe(isoDay)
    .transform(startOfDay);

function isTimeZone(value: string) {
    try {
        new Intl.DateTimeFormat("en-US", { timeZone: value });
        return true;
    } catch {
        return false;
    }
}

/** Fuso de quem faz a requisição: define que dia é hoje. */
export const timeZoneQuerySchema = z.object({
    timeZone: z.string().refine(isTimeZone, "Invalid time zone").default("America/Sao_Paulo"),
});
