import { Request, Response } from "express";
import { toNodeHandler } from "@modelcontextprotocol/node";
import { createMcpHandler } from "@modelcontextprotocol/server";
import AppError from "../errors/AppError";
import { createMcpServer } from "../mcp/server";

// Sem sessão: cada requisição ganha um servidor novo, amarrado ao usuário do JWT.
const mcpHandler = toNodeHandler(
    createMcpHandler(({ authInfo }) => {
        const userId = authInfo?.extra?.userId;
        if (typeof userId !== "string") throw new AppError(401, "Not authenticated");

        return createMcpServer(userId);
    }),
);

export async function handle(req: Request, res: Response) {
    const userId = req.user?.sub;
    if (!userId) throw new AppError(401, "Not authenticated");

    const token = req.headers.authorization?.split(" ")[1] ?? "";
    const auth = { token, clientId: "saveup", scopes: [], extra: { userId } };

    await mcpHandler(Object.assign(req, { auth }), res, req.body);
}
