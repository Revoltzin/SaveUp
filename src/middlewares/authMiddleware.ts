import { Request, Response, NextFunction } from "express";
import { isSessionValid } from "../services/user.service";
import { verifyToken } from "../utils/jwt";
import { SESSION_COOKIE } from "../utils/session";

export async function authJwt(req: Request, res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization;

    const sessionCookie: string | undefined = req.cookies[SESSION_COOKIE];

    if (!authHeader && !sessionCookie) {
        return res.status(401).json({ message: "Token not initialized" });
    }

    // O site usa o cookie; outros clientes enviam o header, que tem prioridade.
    const token = authHeader ? authHeader.split(" ")[1] : sessionCookie;

    if (!token) {
        return res.status(401).json({ message: "Wrong token format" });
    }

    let session;
    try {
        session = verifyToken(token);
    } catch (error) {
        console.error(error);
        return res.status(401).json({ message: "Invalid token or expired" });
    }

    if (!(await isSessionValid(session.sub, session.iat))) {
        return res.status(401).json({ message: "Invalid token or expired" });
    }
    req.user = { sub: session.sub };
    next();
}
