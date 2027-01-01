import { hashPassword } from "../utils/hash";
import prisma from "../lib/prisma";
import { Prisma, User } from "../generated/prisma/client";
import AppError from "../errors/AppError";
import { GoogleProfile } from "./google.service";

interface CreateUserInput {
    name: string;
    email: string;
    password: string;
}

export async function createUser({ name, email, password }: CreateUserInput) {
    const hashedPassword = await hashPassword(password);

    try {
        const user = await prisma.user.create({
            data: { name, email, password: hashedPassword },
        });
        return user;
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
            throw new AppError(409, "Email already registered");
        }
        throw error;
    }
}

export function toPublicUser({ password: _password, googleId: _googleId, ...user }: User) {
    return user;
}

/**
 * O cadastro com senha não confirma o e-mail. Por isso, um login do Google nunca é ligado sozinho
 * a uma conta com senha: alguém poderia tê-la criado antes com o e-mail de outra pessoa.
 */
export async function findOrCreateGoogleUser({ googleId, email, name }: GoogleProfile) {
    const existing = await prisma.user.findUnique({ where: { googleId } });
    if (existing) return existing;

    try {
        return await prisma.user.create({ data: { googleId, email, name } });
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
