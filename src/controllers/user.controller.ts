import { Request, Response } from "express";
import { unsubscribeQuerySchema, updateMeSchema } from "../schemas/user.schema";
import { setWeeklySummary, unsubscribe } from "../services/weeklySummary.service";
import { findUserById, toPublicUser } from "../services/user.service";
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

    const { weeklySummary } = updateMeSchema.parse(req.body);
    res.json(toPublicUser(await setWeeklySummary(userId, weeklySummary)));
}

export async function cancelSummary(req: Request, res: Response) {
    const { token } = unsubscribeQuerySchema.parse(req.query);

    await unsubscribe(token);
    res.status(204).end();
}
