import { Request, Response } from "express";
import env from "../config/env";
import AppError from "../errors/AppError";
import {
    getGoogleProfile,
    GoogleFlow,
    isGoogleConfigured,
    startGoogleFlow,
} from "../services/google.service";
import { findOrCreateGoogleUser } from "../services/user.service";
import { cookieOptions, startSession } from "../utils/session";

const FLOW_COOKIE = "saveup_google";
const TEN_MINUTES = 10 * 60 * 1000;

type LoginError = "indisponivel" | "cancelado" | "conta_existente" | "falha";

// Estas rotas são abertas pelo navegador, então os erros voltam para a tela de login.
function backToLogin(res: Response, error: LoginError) {
    res.redirect(`${env.WEB_URL}/entrar?erro=${error}`);
}

function readFlow(value: unknown): GoogleFlow | undefined {
    try {
        const flow = JSON.parse(String(value));
        if (flow?.state && flow.nonce && flow.codeVerifier) return flow;
    } catch {
        // Cookie ausente ou inválido.
    }
    return undefined;
}

export async function googleStart(_req: Request, res: Response) {
    if (!isGoogleConfigured()) return backToLogin(res, "indisponivel");

    const { url, flow } = await startGoogleFlow();
    res.cookie(FLOW_COOKIE, JSON.stringify(flow), { ...cookieOptions, maxAge: TEN_MINUTES });
    res.redirect(url);
}

export async function googleCallback(req: Request, res: Response) {
    const flow = readFlow(req.cookies[FLOW_COOKIE]);
    res.clearCookie(FLOW_COOKIE, cookieOptions);

    const { code, state, error } = req.query;
    if (!flow || state !== flow.state) return backToLogin(res, "falha");
    if (error) return backToLogin(res, error === "access_denied" ? "cancelado" : "falha");
    if (typeof code !== "string") return backToLogin(res, "falha");

    try {
        const user = await findOrCreateGoogleUser(await getGoogleProfile(code, flow));
        startSession(res, user.id);
        res.redirect(`${env.WEB_URL}/inicio`);
    } catch (cause) {
        if (cause instanceof AppError && cause.statusCode === 409) {
            return backToLogin(res, "conta_existente");
        }
        // Só a mensagem: o erro completo pode carregar o código e o segredo do cliente.
        console.error("[google]", cause instanceof Error ? cause.message : "unknown error");
        backToLogin(res, "falha");
    }
}
