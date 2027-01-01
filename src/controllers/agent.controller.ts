import { Request, Response } from "express";
import AppError from "../errors/AppError";
import { chatSchema } from "../schemas/agent.schema";
import * as agentService from "../services/agent.service";

export async function chat(req: Request, res: Response) {
    const userId = req.user?.sub;
    if (!userId) throw new AppError(401, "Not authenticated");

    const { message, history } = chatSchema.parse(req.body);

    res.status(200).json(await agentService.chat({ userId, message, history }));
}
