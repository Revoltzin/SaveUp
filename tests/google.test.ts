import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OAuth2Client } from "google-auth-library";
import request from "supertest";
import app from "./server";
import env from "../src/config/env";
import prisma from "../src/lib/prisma";
import { lastToken, registerAndConfirm } from "./helpers";

const profile = { sub: "google-123", email: "ana@example.com", email_verified: true, name: "Ana" };

function mockGoogle(claims: Record<string, unknown>) {
    vi.spyOn(OAuth2Client.prototype, "getToken").mockImplementation((async () => ({
        tokens: { id_token: "id-token" },
    })) as never);
    vi.spyOn(OAuth2Client.prototype, "verifyIdToken").mockImplementation((async () => ({
        getPayload: () => claims,
    })) as never);
}

async function start(agent: ReturnType<typeof request.agent>) {
    const res = await agent.get("/auth/google");
    return { res, params: new URL(res.headers.location!).searchParams };
}

async function loginWithGoogle(claims: Record<string, unknown> = profile) {
    const agent = request.agent(app);
    const { params } = await start(agent);
    mockGoogle({ nonce: params.get("nonce"), ...claims });
    const res = await agent.get("/auth/google/callback").query({
        code: "code",
        state: params.get("state"),
    });
    return { agent, res };
}

beforeEach(() => {
    env.GOOGLE_CLIENT_ID = "client-id";
    env.GOOGLE_CLIENT_SECRET = "client-secret";
    vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("GET /auth/google", () => {
    it("redireciona para o Google com state, nonce e PKCE", async () => {
        const { res, params } = await start(request.agent(app));

        expect(res.status).toBe(302);
        expect(res.headers.location).toMatch(/^https:\/\/accounts\.google\.com\//);
        expect(params.get("redirect_uri")).toBe(`${env.WEB_URL}/api/auth/google/callback`);
        expect(params.get("code_challenge_method")).toBe("S256");
        expect(params.get("state")).toBeTruthy();
        expect(params.get("nonce")).toBeTruthy();
    });

    it("avisa quando as chaves não foram configuradas", async () => {
        env.GOOGLE_CLIENT_SECRET = "";

        const res = await request(app).get("/auth/google");

        expect(res.headers.location).toBe(`${env.WEB_URL}/entrar?erro=indisponivel`);
    });
});

describe("GET /auth/google/callback", () => {
    it("cria a conta, abre a sessão e reaproveita a conta no login seguinte", async () => {
        const { agent, res } = await loginWithGoogle();

        expect(res.headers.location).toBe(`${env.WEB_URL}/inicio`);
        expect(String(res.headers["set-cookie"])).toMatch(/saveup_session=[^;]+;.*HttpOnly/);

        const me = await agent.get("/me");
        expect(me.status).toBe(200);
        expect(me.body).toMatchObject({ name: "Ana", email: "ana@example.com" });
        expect(me.body).not.toHaveProperty("password");
        expect(me.body).not.toHaveProperty("googleId");

        await loginWithGoogle();
        expect(await prisma.user.count()).toBe(1);
    });

    it("não assume uma conta com senha que usa o mesmo e-mail", async () => {
        await registerAndConfirm({
            name: "Outra",
            email: profile.email,
            password: "senha12345",
        });

        const { agent, res } = await loginWithGoogle();

        expect(res.headers.location).toBe(`${env.WEB_URL}/entrar?erro=conta_existente`);
        expect((await agent.get("/me")).status).toBe(401);
    });

    it("ignora e descarta um cadastro não confirmado de outra pessoa", async () => {
        const password = "senha-de-outra-pessoa";
        await request(app)
            .post("/auth/register")
            .send({ name: "Outra", email: profile.email, password });
        const token = lastToken();

        // O Google pode informar o endereço com maiúsculas.
        const { agent, res } = await loginWithGoogle({ ...profile, email: "Ana@Example.com" });

        expect(res.headers.location).toBe(`${env.WEB_URL}/inicio`);
        expect((await agent.get("/me")).body).toMatchObject({ name: "Ana", email: profile.email });

        const login = await request(app)
            .post("/auth/login")
            .send({ email: profile.email, password });
        const confirm = await request(app).post("/auth/confirm").send({ token, password });
        expect([login.status, confirm.status]).toEqual([401, 400]);
        expect(await prisma.pendingRegistration.count()).toBe(0);
    });

    it.each([
        ["e-mail não verificado", { ...profile, email_verified: false }],
        ["nonce diferente", { ...profile, nonce: "outro" }],
    ])("recusa %s", async (_label, claims) => {
        const { res } = await loginWithGoogle(claims);

        expect(res.headers.location).toBe(`${env.WEB_URL}/entrar?erro=falha`);
        expect(await prisma.user.count()).toBe(0);
    });

    it("recusa state diferente ou ausente sem consultar o Google", async () => {
        const getToken = vi.spyOn(OAuth2Client.prototype, "getToken");
        const agent = request.agent(app);
        await start(agent);

        const wrong = await agent.get("/auth/google/callback?code=code&state=outro");
        const missing = await request(app).get("/auth/google/callback?code=code");

        expect(wrong.headers.location).toBe(`${env.WEB_URL}/entrar?erro=falha`);
        expect(missing.headers.location).toBe(`${env.WEB_URL}/entrar?erro=falha`);
        expect(getToken).not.toHaveBeenCalled();
    });

    it("volta para o login quando a pessoa cancela", async () => {
        const agent = request.agent(app);
        const { params } = await start(agent);

        const res = await agent
            .get("/auth/google/callback")
            .query({ error: "access_denied", state: params.get("state") });

        expect(res.headers.location).toBe(`${env.WEB_URL}/entrar?erro=cancelado`);
    });
});

describe("sessão por cookie", () => {
    it("recusa login com senha em conta criada pelo Google", async () => {
        await loginWithGoogle();

        const res = await request(app)
            .post("/auth/login")
            .send({ email: profile.email, password: "qualquer-coisa" });

        expect(res.status).toBe(401);
    });

    it("login com senha abre a sessão e logout encerra", async () => {
        const credentials = { email: "bia@example.com", password: "senha12345" };
        const agent = request.agent(app);
        await registerAndConfirm({ name: "Bia", ...credentials });
        await agent.post("/auth/login").send(credentials);
        expect((await agent.get("/me")).status).toBe(200);

        expect((await agent.post("/auth/logout")).status).toBe(204);
        expect((await agent.get("/me")).status).toBe(401);
    });
});
