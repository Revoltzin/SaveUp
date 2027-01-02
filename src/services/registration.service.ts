import { createHash, randomBytes } from "node:crypto";
import env from "../config/env";
import AppError from "../errors/AppError";
import { Prisma, User } from "../generated/prisma/client";
import prisma from "../lib/prisma";
import { comparePassword, hashPassword } from "../utils/hash";
import { sendEmail } from "./email.service";

const LINK_LIFETIME = 60 * 60 * 1000; // 1 hora
// Depois do prazo do link, o cadastro ainda espera um reenvio por este tempo.
const PENDING_LIFETIME = 7 * 24 * 60 * 60 * 1000;

interface RegistrationInput {
    name: string;
    email: string;
    password: string;
}

// O token tem 256 bits aleatórios: um hash rápido basta para o banco não guardar o link.
function hashToken(token: string) {
    return createHash("sha256").update(token).digest("hex");
}

function createToken() {
    const token = randomBytes(32).toString("base64url");
    return {
        token,
        data: { tokenHash: hashToken(token), expiresAt: new Date(Date.now() + LINK_LIFETIME) },
    };
}

// As mensagens não trazem o nome informado: quem usa o e-mail de outra pessoa poderia escrever
// um golpe nele.
function sendConfirmation(email: string, token: string) {
    sendEmail({
        to: email,
        subject: "Confirme seu e-mail no SaveUp",
        // Depois do # o navegador não envia ao servidor, então o token não fica em logs de acesso.
        text: `Para criar sua conta, abra o link e digite a senha que você escolheu no cadastro:

${env.WEB_URL}/confirmar#${token}

O link vale por 1 hora e só funciona uma vez.

Se você não fez este cadastro, ignore esta mensagem. Nenhuma conta será criada.`,
    });
}

function sendAccountExists(email: string) {
    sendEmail({
        to: email,
        subject: "Você já tem uma conta no SaveUp",
        text: `Alguém tentou criar uma conta com este e-mail, mas você já tem uma.

Se foi você, entre com sua senha ou com o Google:

${env.WEB_URL}/entrar

Se não foi você, ignore esta mensagem. Nada mudou na sua conta.`,
    });
}

/** Não informa se o e-mail já tem conta: só a dona dele fica sabendo, pela mensagem. */
export async function startRegistration({ name, email, password }: RegistrationInput) {
    // Antes de procurar a conta: o hash é a parte demorada e precisa acontecer nos dois casos.
    const hashedPassword = await hashPassword(password);

    await prisma.pendingRegistration.deleteMany({
        where: { createdAt: { lt: new Date(Date.now() - PENDING_LIFETIME) } },
    });

    const user = await prisma.user.findUnique({ where: { email } });
    if (user) return sendAccountExists(email);

    const { token, data } = createToken();
    await prisma.pendingRegistration.create({
        data: { name, email, password: hashedPassword, ...data },
    });
    sendConfirmation(email, token);
}

/** Cadastro mais recente que ainda espera confirmação. */
export function findPendingRegistration(email: string) {
    return prisma.pendingRegistration.findFirst({
        where: { email, createdAt: { gte: new Date(Date.now() - PENDING_LIFETIME) } },
        orderBy: { createdAt: "desc" },
    });
}

/** Troca o link do cadastro pendente. Sem a senha certa, não faz nada e não avisa quem chamou. */
export async function resendConfirmation(email: string, password: string) {
    const pending = await findPendingRegistration(email);
    const isMatch = await comparePassword(password, pending?.password ?? null);
    if (!pending || !isMatch) return;

    const { token, data } = createToken();
    // updateMany não falha se o cadastro foi confirmado enquanto isso.
    const { count } = await prisma.pendingRegistration.updateMany({
        where: { id: pending.id },
        data,
    });
    if (count) sendConfirmation(email, token);
}

/**
 * Cria a conta. Além do link, pede a senha do cadastro: sem ela, a dona do e-mail poderia ativar,
 * sem perceber, uma conta cuja senha outra pessoa escolheu.
 */
export async function confirmRegistration(token: string, password: string): Promise<User> {
    const invalidLink = new AppError(400, "Invalid or expired link");

    const pending = await prisma.pendingRegistration.findUnique({
        where: { tokenHash: hashToken(token) },
    });
    if (!pending || pending.expiresAt < new Date()) throw invalidLink;

    if (!(await comparePassword(password, pending.password))) {
        throw new AppError(401, "Invalid credentials");
    }

    const { name, email } = pending;
    try {
        return await prisma.$transaction(async (tx) => {
            // Entre duas confirmações simultâneas, só uma consegue apagar o cadastro.
            const { count } = await tx.pendingRegistration.deleteMany({
                where: { id: pending.id, tokenHash: pending.tokenHash },
            });
            if (!count) throw invalidLink;

            const user = await tx.user.create({
                data: { name, email, password: pending.password },
            });
            await tx.pendingRegistration.deleteMany({ where: { email } });
            return user;
        });
    } catch (error) {
        // O e-mail ganhou uma conta por outro caminho, como o Google.
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
            throw invalidLink;
        }
        throw error;
    }
}
