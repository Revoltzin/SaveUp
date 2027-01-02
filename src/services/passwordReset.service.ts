import env from "../config/env";
import AppError from "../errors/AppError";
import prisma from "../lib/prisma";
import { hashPassword } from "../utils/hash";
import { createLinkToken, hashToken } from "../utils/linkToken";
import { sendEmail } from "./email.service";

/** Envia o link se houver conta. Quem chama não deve esperar: a demora revelaria se ela existe. */
export async function requestPasswordReset(email: string) {
    await prisma.passwordReset.deleteMany({ where: { expiresAt: { lte: new Date() } } });

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return;

    const { token, data } = createLinkToken();
    await prisma.passwordReset.create({ data: { userId: user.id, ...data } });
    sendEmail({
        to: email,
        subject: "Crie uma nova senha no SaveUp",
        // Depois do # o navegador não envia ao servidor, então o token não fica em logs de acesso.
        text: `Para criar uma nova senha, abra o link:

${env.WEB_URL}/nova-senha#${token}

O link vale por 1 hora e só funciona uma vez.

Se não foi você que pediu, ignore esta mensagem. Sua senha continua a mesma.`,
    });
}

function findValidReset(token: string) {
    return prisma.passwordReset.findFirst({
        where: { tokenHash: hashToken(token), expiresAt: { gt: new Date() } },
    });
}

export async function assertValidResetToken(token: string) {
    if (!(await findValidReset(token))) throw new AppError(400, "Invalid or expired link");
}

/** Troca a senha e encerra as sessões abertas. Devolve o id da conta. */
export async function resetPassword(token: string, password: string): Promise<string> {
    const invalidLink = new AppError(400, "Invalid or expired link");
    const hashedPassword = await hashPassword(password);

    const reset = await findValidReset(token);
    if (!reset) throw invalidLink;

    const user = await prisma.$transaction(async (tx) => {
        // Entre dois usos simultâneos do link, só um consegue apagá-lo.
        const { count } = await tx.passwordReset.deleteMany({ where: { id: reset.id } });
        if (!count) throw invalidLink;

        await tx.passwordReset.deleteMany({ where: { userId: reset.userId } });
        return tx.user.update({
            where: { id: reset.userId },
            data: { password: hashedPassword, passwordChangedAt: new Date() },
        });
    });

    sendEmail({
        to: user.email,
        subject: "Sua senha do SaveUp foi alterada",
        text: `A senha da sua conta acabou de ser alterada, e as outras sessões foram encerradas.

Se não foi você, crie uma nova senha agora e confira a segurança do seu e-mail:

${env.WEB_URL}/esqueci-senha`,
    });
    return user.id;
}
