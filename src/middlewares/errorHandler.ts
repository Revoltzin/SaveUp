import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import AppError from "../errors/AppError";

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
    if (err instanceof ZodError) {
        return res.status(400).json({
            message: "Validation error",
            errors: err.issues.map((issue) => ({
                path: issue.path.join("."),
                message: issue.message,
            })),
        });
    }

    if (err instanceof AppError) return res.status(err.statusCode).json({ message: err.message });

    // Erros do Express ao ler a requisição, como JSON inválido (400) ou grande demais (413).
    if (err instanceof Error && "status" in err && "expose" in err && err.expose === true) {
        return res.status(Number(err.status)).json({ message: err.message });
    }

    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
}
