import AppError from "../errors/AppError";
import prisma from "../lib/prisma";
import { comparePassword } from "../utils/hash";
import { sendEmail } from "./email.service";

interface Confirmation {
    password?: string | undefined;
    email?: string | undefined;
}

/**
 * Apaga a conta e tudo o que pertence a ela, ou nada. Uma sessão aberta não basta: pede a senha
 * ou, em contas só do Google, o e-mail digitado.
 *
 * Uma tabela nova com dados da pessoa precisa entrar aqui. As chaves do banco recusam a exclusão
 * se algo ficar para trás, e tests/accountDeletion.test.ts confere todas as tabelas.
 */
export async function deleteAccount(userId: string, { password = "", email }: Confirmation) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError(404, "User not found");

    const isConfirmed = user.password
        ? await comparePassword(password, user.password)
        : email === user.email;
    // 403, e não 401: a sessão continua válida.
    if (!isConfirmed) throw new AppError(403, "Confirmation does not match");

    await prisma.$transaction([
        prisma.contribution.deleteMany({ where: { goal: { userId } } }),
        prisma.savingsGoal.deleteMany({ where: { userId } }),
        prisma.transaction.deleteMany({ where: { userId } }),
        prisma.budget.deleteMany({ where: { userId } }),
        prisma.category.deleteMany({ where: { userId } }),
        prisma.passwordReset.deleteMany({ where: { userId } }),
        prisma.pendingRegistration.deleteMany({ where: { email: user.email } }),
        prisma.user.delete({ where: { id: userId } }),
    ]);

    sendEmail({
        to: user.email,
        subject: "Sua conta do SaveUp foi excluída",
        text: `Sua conta e todos os dados dela foram apagados do SaveUp: metas, aportes, movimentações, categorias e orçamentos. Não é possível recuperá-los.

Você não receberá mais mensagens nossas.

Se não foi você, confira a segurança do seu e-mail e das senhas que você usa.`,
    });
}
