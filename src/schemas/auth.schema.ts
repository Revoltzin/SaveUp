import { z } from "zod";

// O site usa os mesmos limites (web/src/lib/limits.ts).
const MAX_NAME = 100;
const MAX_EMAIL = 254;
// O bcrypt ignora o que passa de 72 bytes. Acentos e emojis ocupam mais de um byte.
const MAX_PASSWORD_BYTES = 72;

export const userName = z.string().trim().min(2).max(MAX_NAME);

const newPassword = z
    .string()
    .min(8)
    .refine((value) => Buffer.byteLength(value) <= MAX_PASSWORD_BYTES, {
        message: `Must be at most ${MAX_PASSWORD_BYTES} bytes`,
    });

export const registerSchema = z.object({
    name: userName,
    email: z.string().max(MAX_EMAIL).email().toLowerCase(),
    password: newPassword,
});

// Sem os limites do cadastro: eles bloqueariam contas criadas antes de existirem.
export const loginSchema = z.object({
    email: z.string().email().toLowerCase(),
    password: z.string().min(1),
});

export const confirmSchema = z.object({
    token: z.string().min(1),
    password: z.string().min(1),
});

export const forgotPasswordSchema = z.object({ email: z.string().email().toLowerCase() });

export const resetPasswordSchema = z.object({
    token: z.string().min(1),
    password: newPassword,
});
