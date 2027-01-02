import { Request, Response } from "express";
import { createContributionSchema } from "../schemas/contribution.schema";
import {
    createContribution,
    deleteContribution,
    listContributionsByGoal,
} from "../services/contribution.service";
import AppError from "../errors/AppError";

export async function create(req: Request<{ id: string }>, res: Response) {
    const userId = req.user?.sub;

    if (!userId) throw new AppError(401, "Not authenticated");

    const { id: goalId } = req.params;

    const { amount } = createContributionSchema.parse(req.body);

    const contribution = await createContribution({ userId, goalId, amount });

    res.status(201).json(contribution);
}

export async function list(req: Request<{ id: string }>, res: Response) {
    const userId = req.user?.sub;

    if (!userId) throw new AppError(401, "Not authenticated");

    const { id: goalId } = req.params;

    const contributions = await listContributionsByGoal(goalId, userId);

    res.status(200).json(contributions);
}

export async function remove(req: Request<{ id: string; contributionId: string }>, res: Response) {
    const userId = req.user?.sub;

    if (!userId) throw new AppError(401, "Not authenticated");

    const { id: goalId, contributionId } = req.params;

    await deleteContribution(contributionId, goalId, userId);

    res.status(204).send();
}
