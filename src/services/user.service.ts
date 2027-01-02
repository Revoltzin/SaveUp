import prisma from "../lib/prisma";
import { Prisma, User } from "../generated/prisma/client";
import AppError from "../errors/AppError";
import { GoogleProfile } from "./google.service";

/** Só o que o site pode ver: um campo novo no banco não aparece aqui sozinho. */
export function toPublicUser({ id, name, email, password, weeklySummary, createdAt }: User) {
    return { id, name, email, hasPassword: password !== null, weeklySummary, createdAt };
}

/** A sessão vale se a conta existe e a senha não mudou depois que ela foi aberta. */
export async function isSessionValid(userId: string, issuedAt: number) {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { passwordChangedAt: true },
    });
    if (!user) return false;
    // O JWT guarda o horário em segundos inteiros.
    return issuedAt >= Math.floor((user.passwordChangedAt?.getTime() ?? 0) / 1000);
}

/**
 * Um login do Google nunca é ligado sozinho a uma conta com senha: as mais antigas foram criadas
 * sem confirmar o e-mail, e outra pessoa pode ter escolhido a senha.
 *
 * Um cadastro ainda não confirmado não impede nada, e é descartado aqui.
 */
export async function findOrCreateGoogleUser({ googleId, name, ...profile }: GoogleProfile) {
    const email = profile.email.toLowerCase();

    const existing = await prisma.user.findUnique({ where: { googleId } });
    if (existing) return existing;

    try {
        const [user] = await prisma.$transaction([
            prisma.user.create({ data: { googleId, email, name } }),
            prisma.pendingRegistration.deleteMany({ where: { email } }),
        ]);
        return user;
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
            // Dois retornos simultâneos do mesmo primeiro login.
            const created = await prisma.user.findUnique({ where: { googleId } });
            if (created) return created;
            throw new AppError(409, "Email already registered");
        }
        throw error;
    }
}

export async function findUserByEmail(email: string) {
    return prisma.user.findUnique({ where: { email } });
}

export async function findUserById(id: string) {
    return prisma.user.findUnique({ where: { id } });
}

interface UpdateUserInput {
    name?: string | undefined;
    weeklySummary?: boolean | undefined;
}

export async function updateUser(id: string, { name, weeklySummary }: UpdateUserInput) {
    return prisma.user.update({
        where: { id },
        data: {
            ...(name !== undefined && { name }),
            ...(weeklySummary !== undefined && { weeklySummary }),
            // Quem ativa no meio da semana recebe o primeiro resumo na segunda seguinte.
            ...(weeklySummary && { summaryCheckedAt: new Date() }),
        },
    });
}
