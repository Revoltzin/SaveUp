import { Request, Response } from "express";
import { setBudgetSchema } from "../schemas/budget.schema";
import { listBudgetsByUser, removeBudget, setBudget } from "../services/budget.service";
import AppError from "../errors/AppError";

export async function list(req: Request, res: Response) {
    const userId = req.user?.sub;
    if (!userId) throw new AppError(401, "Not authenticated");

    res.status(200).json(await listBudgetsByUser(userId));
}

export async function set(req: Request<{ categoryId: string }>, res: Response) {
    const userId = req.user?.sub;
    if (!userId) throw new AppError(401, "Not authenticated");

    const { amount } = setBudgetSchema.parse(req.body);

    res.status(200).json(await setBudget(req.params.categoryId, userId, amount));
}

export async function remove(req: Request<{ categoryId: string }>, res: Response) {
    const userId = req.user?.sub;
    if (!userId) throw new AppError(401, "Not authenticated");

    await removeBudget(req.params.categoryId, userId);

    res.status(204).send();
}
