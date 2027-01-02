import { Request, Response } from "express";
import { deleteMeSchema, unsubscribeQuerySchema, updateMeSchema } from "../schemas/user.schema";
import { deleteAccount } from "../services/accountDeletion.service";
import { unsubscribe } from "../services/weeklySummary.service";
import { findUserById, toPublicUser, updateUser } from "../services/user.service";
import { endSession } from "../utils/session";
import AppError from "../errors/AppError";

export async function me(req: Request, res: Response) {
    const userId = req.user?.sub;
    if (!userId) throw new AppError(401, "Not authenticated");

    const user = await findUserById(userId);
    if (!user) throw new AppError(404, "User not found");

    res.json(toPublicUser(user));
}

export async function updateMe(req: Request, res: Response) {
    const userId = req.user?.sub;
    if (!userId) throw new AppError(401, "Not authenticated");

    const data = updateMeSchema.parse(req.body);
    res.json(toPublicUser(await updateUser(userId, data)));
}

export async function deleteMe(req: Request, res: Response) {
    const userId = req.user?.sub;
    if (!userId) throw new AppError(401, "Not authenticated");

    await deleteAccount(userId, deleteMeSchema.parse(req.body));
    endSession(res);
    res.status(204).end();
}

export async function cancelSummary(req: Request, res: Response) {
    const { token } = unsubscribeQuerySchema.parse(req.query);

    await unsubscribe(token);
    res.status(204).end();
}
