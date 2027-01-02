import { Request, Response } from "express";
import { timeZoneQuerySchema } from "../schemas/common";
import { getStreak } from "../services/streak.service";
import AppError from "../errors/AppError";

export async function get(req: Request, res: Response) {
    const userId = req.user?.sub;
    if (!userId) throw new AppError(401, "Not authenticated");

    const { timeZone } = timeZoneQuerySchema.parse(req.query);

    res.status(200).json(await getStreak(userId, timeZone));
}
