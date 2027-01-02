import { Request, Response } from "express";
import { z } from "zod";
import {
    confirmSchema,
    forgotPasswordSchema,
    loginSchema,
    registerSchema,
    resetPasswordSchema,
} from "../schemas/auth.schema";
import { isLeakedPassword } from "../services/leakedPassword.service";
import {
    assertValidResetToken,
    requestPasswordReset,
    resetPassword,
} from "../services/passwordReset.service";
import {
    confirmRegistration,
    findPendingRegistration,
    resendConfirmation,
    startRegistration,
} from "../services/registration.service";
import { findUserByEmail } from "../services/user.service";
import { comparePassword } from "../utils/hash";
import { endSession, startSession } from "../utils/session";
import AppError from "../errors/AppError";

const CHECK_EMAIL = { message: "If this email can be used, a message with next steps was sent" };

async function assertNotLeaked(password: string) {
    if (!(await isLeakedPassword(password))) return;
    throw new z.ZodError([
        {
            code: "custom",
            path: ["password"],
            message: "Password is too common or has appeared in a data breach",
            input: undefined,
        },
    ]);
}

export async function register(req: Request, res: Response) {
    const { name, email, password } = registerSchema.parse(req.body);

    await assertNotLeaked(password);
    await startRegistration({ name, email, password });
    res.status(202).json(CHECK_EMAIL);
}

export async function resend(req: Request, res: Response) {
    const { email, password } = loginSchema.parse(req.body);

    await resendConfirmation(email, password);
    res.status(202).json(CHECK_EMAIL);
}

export async function confirm(req: Request, res: Response) {
    const { token, password } = confirmSchema.parse(req.body);

    const user = await confirmRegistration(token, password);
    startSession(res, user.id);
    res.status(204).end();
}

export async function login(req: Request, res: Response) {
    const { email, password } = loginSchema.parse(req.body);

    const [user, pending] = await Promise.all([
        findUserByEmail(email),
        findPendingRegistration(email),
    ]);
    // Uma única comparação em todos os casos, para o tempo não revelar qual deles é.
    // Contas criadas pelo Google não têm senha.
    const account = user ?? pending;
    const isMatch = await comparePassword(password, account?.password ?? null);
    if (!account || !isMatch) throw new AppError(401, "Invalid credentials");
    if (!user) throw new AppError(403, "Email not confirmed");

    startSession(res, user.id);
    res.status(204).end();
}

export function forgotPassword(req: Request, res: Response) {
    const { email } = forgotPasswordSchema.parse(req.body);

    // A resposta sai antes da busca: o tempo não pode revelar se a conta existe.
    res.status(202).json(CHECK_EMAIL);
    requestPasswordReset(email).catch((cause: unknown) => {
        console.error("[password-reset]", cause instanceof Error ? cause.name : "unknown error");
    });
}

export async function changeForgottenPassword(req: Request, res: Response) {
    const { token, password } = resetPasswordSchema.parse(req.body);

    await assertValidResetToken(token);
    await assertNotLeaked(password);
    startSession(res, await resetPassword(token, password));
    res.status(204).end();
}

export function logout(_req: Request, res: Response) {
    endSession(res);
    res.status(204).end();
}
