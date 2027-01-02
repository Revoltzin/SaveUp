import bcrypt from "bcrypt";
import { createHash } from "node:crypto";
import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import app from "./server";
import {
    lastToken,
    mockEmails,
    mockLeakedPasswords,
    registerAndConfirm,
    sentEmails,
} from "./helpers";
import prisma from "../src/lib/prisma";
import { hashPassword } from "../src/utils/hash";

const credentials = {
    name: "Jane Doe",
    email: "jane@example.com",
    password: "senha12345",
};

describe("POST /auth/register", () => {
    it("responde igual para e-mail novo e já cadastrado, e avisa só por e-mail", async () => {
        const first = await request(app).post("/auth/register").send(credentials);
        expect(await prisma.user.count()).toBe(0);
        expect(sentEmails[0]).toMatchObject({ to: credentials.email });
        expect(sentEmails[0]!.text).toContain("/confirmar#");

        await request(app)
            .post("/auth/confirm")
            .send({ token: lastToken(), password: credentials.password });
        const hash = vi.spyOn(bcrypt, "hash");
        const second = await request(app)
            .post("/auth/register")
            // Maiúsculas não criam outra conta.
            .send({ ...credentials, email: "JANE@example.com", password: "outra-senha-123" });

        expect([first.status, second.status]).toEqual([202, 202]);
        expect(second.body).toEqual(first.body);
        expect(Object.keys(second.headers).sort()).toEqual(Object.keys(first.headers).sort());
        // O hash é a parte demorada: precisa acontecer também quando a conta existe.
        expect(hash).toHaveBeenCalledOnce();
        hash.mockRestore();

        expect(sentEmails).toHaveLength(2);
        expect(sentEmails[1]).toMatchObject({
            to: credentials.email,
            subject: "Você já tem uma conta no SaveUp",
        });
        expect(await prisma.pendingRegistration.count()).toBe(0);
    });

    it("não espera o envio nem revela que ele falhou", async () => {
        const error = vi.spyOn(console, "error").mockImplementation(() => {});
        mockEmails().mockRejectedValueOnce(
            Object.assign(new Error(`rejected ${credentials.email}`), { code: "EENVELOPE" }),
        );

        const res = await request(app).post("/auth/register").send(credentials);

        expect(res.status).toBe(202);
        expect(error).toHaveBeenCalledWith("[email] send failed:", "EENVELOPE");
        error.mockRestore();
    });

    it("rejeita input inválido com 400", async () => {
        const res = await request(app).post("/auth/register").send({
            name: "J",
            email: "not-an-email",
            password: "123",
        });

        expect(res.status).toBe(400);
        expect(res.body.message).toBe("Validation error");
    });

    it.each([
        ["nome com 100 caracteres", { name: "a".repeat(100) }, 202],
        ["nome com 101 caracteres", { name: "a".repeat(101) }, 400],
        ["nome só com espaços", { name: "     " }, 400],
        ["senha com 72 bytes", { password: "a".repeat(72) }, 202],
        ["senha com 73 bytes", { password: "a".repeat(73) }, 400],
        ["senha com 36 acentos (72 bytes)", { password: "é".repeat(36) }, 202],
        ["senha com 37 acentos (74 bytes)", { password: "é".repeat(37) }, 400],
        ["senha com 18 emojis (72 bytes)", { password: "🌱".repeat(18) }, 202],
        ["senha com 19 emojis (76 bytes)", { password: "🌱".repeat(19) }, 400],
    ])("limites dos campos: %s", async (_label, overrides, status) => {
        const res = await request(app)
            .post("/auth/register")
            .send({ ...credentials, ...overrides });

        expect(res.status).toBe(status);
        if (status === 400) expect(res.body.errors[0].path).toBe(Object.keys(overrides)[0]);
    });

    it("limita o e-mail a 254 caracteres", async () => {
        // Partes do domínio têm no máximo 63 caracteres.
        const domain = `${"b".repeat(60)}.${"c".repeat(60)}.${"d".repeat(60)}.com`;
        const emailWith = (length: number) => `${"a".repeat(length - domain.length - 1)}@${domain}`;
        const register = (email: string) =>
            request(app)
                .post("/auth/register")
                .send({ ...credentials, email });

        expect((await register(emailWith(254))).status).toBe(202);

        const tooLong = await register(emailWith(255));
        expect(tooLong.status).toBe(400);
        expect(tooLong.body.errors).toEqual([
            expect.objectContaining({ path: "email", message: expect.stringContaining("254") }),
        ]);
    });

    it("recusa senha comum ou vazada, sem enviar a senha nem o hash completo", async () => {
        const fetch = mockLeakedPasswords(["12345678"]);

        const res = await request(app)
            .post("/auth/register")
            .send({ ...credentials, password: "12345678" });

        expect(res.status).toBe(400);
        expect(res.body.errors[0].path).toBe("password");
        expect(await prisma.pendingRegistration.count()).toBe(0);

        const hash = createHash("sha1").update("12345678").digest("hex").toUpperCase();
        expect(fetch).toHaveBeenCalledOnce();
        expect(String(fetch.mock.calls[0]![0])).toBe(
            `https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`,
        );
    });

    it("aceita o cadastro quando a checagem de senhas vazadas está fora do ar", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const fetch = vi.spyOn(globalThis, "fetch");

        fetch.mockRejectedValueOnce(new DOMException("timeout", "TimeoutError"));
        const offline = await request(app).post("/auth/register").send(credentials);
        fetch.mockResolvedValueOnce(new Response("", { status: 503 }));
        const failing = await request(app)
            .post("/auth/register")
            .send({ ...credentials, email: "outra@example.com" });

        expect([offline.status, failing.status]).toEqual([202, 202]);
        expect(JSON.stringify(warn.mock.calls)).not.toContain(credentials.password);
        warn.mockRestore();
    });

    it("ignora campos desconhecidos, como role", async () => {
        await registerAndConfirm({
            ...credentials,
            role: "admin",
            id: "escolhido",
            googleId: "escolhido",
        } as typeof credentials);

        const user = await prisma.user.findUniqueOrThrow({ where: { email: credentials.email } });
        expect(user).not.toHaveProperty("role");
        expect(user.id).not.toBe("escolhido");
        expect(user.googleId).toBeNull();
    });
});

describe("POST /auth/confirm", () => {
    const { email, password } = credentials;
    const confirm = (body: object) => request(app).post("/auth/confirm").send(body);
    const login = (body: object) => request(app).post("/auth/login").send(body);

    it("libera o login só depois da confirmação e abre a sessão sem devolver a senha", async () => {
        await request(app).post("/auth/register").send(credentials);

        // Só quem sabe a senha descobre que falta confirmar.
        expect((await login({ email, password: "senha-errada" })).status).toBe(401);
        const before = await login({ email, password });
        expect(before.status).toBe(403);
        expect(before.get("Set-Cookie")).toBeUndefined();

        const agent = request.agent(app);
        const res = await agent.post("/auth/confirm").send({ token: lastToken(), password });
        expect(res.status).toBe(204);
        const me = await agent.get("/me");
        expect(me.body).toMatchObject({ name: credentials.name, email });
        expect(me.body).not.toHaveProperty("password");
        expect((await login({ email, password })).status).toBe(204);
    });

    it("recusa link inválido, reutilizado ou expirado", async () => {
        await request(app).post("/auth/register").send(credentials);
        const token = lastToken();
        expect((await confirm({ token: "invalido", password })).status).toBe(400);

        await prisma.pendingRegistration.updateMany({ data: { expiresAt: new Date() } });
        expect((await confirm({ token, password })).status).toBe(400);
        expect(await prisma.user.count()).toBe(0);

        await prisma.pendingRegistration.updateMany({
            data: { expiresAt: new Date(Date.now() + 60_000) },
        });
        const statuses = (
            await Promise.all([confirm({ token, password }), confirm({ token, password })])
        ).map((res) => res.status);
        expect(statuses.sort()).toEqual([204, 400]);
        expect((await confirm({ token, password })).status).toBe(400);
        expect(await prisma.user.count()).toBe(1);
    });

    it("não guarda o token no banco, só o hash", async () => {
        await request(app).post("/auth/register").send(credentials);

        const pending = await prisma.pendingRegistration.findFirstOrThrow();
        expect(lastToken().length).toBeGreaterThanOrEqual(43);
        expect(JSON.stringify(pending)).not.toContain(lastToken());
        expect(JSON.stringify(pending)).not.toContain(password);
    });

    it("a dona do e-mail se cadastra mesmo após um cadastro não confirmado de terceiros", async () => {
        await request(app)
            .post("/auth/register")
            .send({ name: "Terceiro", email, password: "senha-do-terceiro" });
        const strangerToken = lastToken();

        // Abrir o link do terceiro não ativa a conta com a senha dele.
        expect((await confirm({ token: strangerToken, password })).status).toBe(401);

        expect((await registerAndConfirm(credentials)).status).toBe(204);

        const stranger = { email, password: "senha-do-terceiro" };
        expect((await login(stranger)).status).toBe(401);
        expect((await confirm({ ...stranger, token: strangerToken })).status).toBe(400);
        expect((await prisma.user.findFirstOrThrow()).name).toBe(credentials.name);
    });
});

describe("POST /auth/confirm/resend", () => {
    const { email, password } = credentials;
    const resend = (body: object) => request(app).post("/auth/confirm/resend").send(body);

    it("troca o link, mesmo expirado, e invalida o anterior", async () => {
        await request(app).post("/auth/register").send(credentials);
        const oldToken = lastToken();
        await prisma.pendingRegistration.updateMany({ data: { expiresAt: new Date() } });

        expect((await resend({ email, password })).status).toBe(202);

        const confirm = (token: string) =>
            request(app).post("/auth/confirm").send({ token, password });
        expect((await confirm(oldToken)).status).toBe(400);
        expect((await confirm(lastToken())).status).toBe(204);
    });

    it("responde igual sem cadastro, com conta pronta ou com senha errada", async () => {
        await registerAndConfirm({ ...credentials, email: "pronta@example.com" });
        await request(app).post("/auth/register").send(credentials);
        sentEmails.length = 0;

        const valid = await resend({ email, password });
        expect(sentEmails).toHaveLength(1);

        for (const body of [
            { email: "ninguem@example.com", password },
            { email: "pronta@example.com", password },
            { email, password: "senha-errada" },
        ]) {
            const res = await resend(body);
            expect([res.status, res.body]).toEqual([valid.status, valid.body]);
        }
        expect(sentEmails).toHaveLength(1);
    });
});

describe("POST /auth/login", () => {
    it("abre a sessão só no cookie httpOnly, sem token no corpo", async () => {
        await registerAndConfirm(credentials);

        const res = await request(app).post("/auth/login").send({
            email: credentials.email,
            password: credentials.password,
        });

        expect(res.status).toBe(204);
        expect(res.text).toBe("");
        expect(res.get("Set-Cookie")?.join()).toMatch(/saveup_session=[^;]+;.*HttpOnly/);
    });

    it("aceita contas antigas com senha fora das regras atuais", async () => {
        const fetch = mockLeakedPasswords(["12345678"]);
        for (const [email, password] of [
            ["comum@example.com", "12345678"],
            ["longa@example.com", "é".repeat(60)],
        ] as const) {
            await prisma.user.create({
                data: { name: "Antiga", email, password: await hashPassword(password) },
            });
            const res = await request(app).post("/auth/login").send({ email, password });
            expect(res.status).toBe(204);
        }
        expect(fetch).not.toHaveBeenCalled();
    });

    it("rejeita senha errada com 401", async () => {
        await registerAndConfirm(credentials);

        const res = await request(app).post("/auth/login").send({
            email: credentials.email,
            password: "senha-errada",
        });

        expect(res.status).toBe(401);
    });

    it("rejeita email inexistente com 401", async () => {
        const res = await request(app).post("/auth/login").send({
            email: "ninguem@example.com",
            password: "qualquer-coisa",
        });

        expect(res.status).toBe(401);
    });

    it("compara a senha mesmo sem conta, para o tempo não revelar quem tem cadastro", async () => {
        const compare = vi.spyOn(bcrypt, "compare");

        const res = await request(app)
            .post("/auth/login")
            .send({ email: "ninguem@example.com", password: "qualquer-coisa" });

        expect(res.body.message).toBe("Invalid credentials");
        expect(compare).toHaveBeenCalledOnce();
        compare.mockRestore();
    });
});
