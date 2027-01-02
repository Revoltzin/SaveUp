import prisma from "../lib/prisma";
import { Prisma, User } from "../generated/prisma/client";
import AppError from "../errors/AppError";
import { GoogleProfile } from "./google.service";

export function toPublicUser({ password: _password, googleId: _googleId, ...user }: User) {
    return user;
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
