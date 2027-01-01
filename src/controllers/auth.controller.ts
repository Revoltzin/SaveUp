import { Request, Response } from "express";
import { registerSchema, loginSchema } from "../schemas/auth.schema";
import { createUser, findUserByEmail, toPublicUser } from "../services/user.service";
import { comparePassword } from "../utils/hash";
import { endSession, startSession } from "../utils/session";
import AppError from "../errors/AppError";

export async function register(req: Request, res: Response) {
    const { name, email, password } = registerSchema.parse(req.body);

    const user = await createUser({ name, email, password });

    res.status(201).json(toPublicUser(user));
}

export async function login(req: Request, res: Response) {
    const { email, password } = loginSchema.parse(req.body);

    const user = await findUserByEmail(email);
    // Contas criadas pelo Google não têm senha.
    if (!user?.password) throw new AppError(401, "Invalid credentials");

    const isMatch = await comparePassword(password, user.password);
    if (!isMatch) throw new AppError(401, "Invalid credentials");

    const token = startSession(res, user.id);

    res.json({ token });
}

export function logout(_req: Request, res: Response) {
    endSession(res);
    res.status(204).end();
}
