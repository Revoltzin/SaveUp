import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import app from "./server";
import prisma from "../src/lib/prisma";
import { mockLeakedPasswords, registerAndConfirm, sentEmails, sessionToken } from "./helpers";

const email = "jane@example.com";
const oldPassword = "senha-antiga-123";
const password = "senha-nova-456";
let session: string;

const forgot = (body: object) => request(app).post("/auth/password/forgot").send(body);
const reset = (body: object) => request(app).post("/auth/password/reset").send(body);
const login = (value: string) => request(app).post("/auth/login").send({ email, password: value });
const me = (token: string) => request(app).get("/me").set("Authorization", `Bearer ${token}`);

/** O envio acontece depois da resposta. */
async function askForLink() {
    const before = sentEmails.length;
    await forgot({ email });
    await vi.waitFor(() => expect(sentEmails.length).toBe(before + 1));
    return /\/nova-senha#(\S+)/.exec(sentEmails.at(-1)!.text)?.[1] ?? "";
}

beforeEach(async () => {
    session = sessionToken(
        await registerAndConfirm({ name: "Jane", email, password: oldPassword }),
    );
    sentEmails.length = 0;
});

describe("POST /auth/password/forgot", () => {
    it("responde igual com e sem conta, e só escreve para quem tem conta", async () => {
        const missing = await forgot({ email: "ninguem@example.com" });
        const existing = await forgot({ email: "JANE@example.com" });

        expect([missing.status, existing.status]).toEqual([202, 202]);
        expect(missing.body).toEqual(existing.body);
        await vi.waitFor(() => expect(sentEmails).toHaveLength(1));
        expect(sentEmails[0]!.to).toBe(email);
    });

    it("guarda só o hash do token e não muda a senha", async () => {
        const token = await askForLink();

        expect(token.length).toBeGreaterThanOrEqual(43);
        expect(JSON.stringify(await prisma.passwordReset.findMany())).not.toContain(token);
        expect((await login(oldPassword)).status).toBe(204);
        expect((await me(session)).status).toBe(200);
    });
});

describe("POST /auth/password/reset", () => {
    it("troca a senha, encerra as sessões antigas, abre uma nova e avisa por e-mail", async () => {
        // A sessão antiga é de um segundo anterior, que é a precisão do JWT.
        await new Promise((resolve) => setTimeout(resolve, 1000));
        const token = await askForLink();

        const res = await reset({ token, password });

        expect(res.status).toBe(204);
        expect((await me(session)).status).toBe(401);
        expect((await me(sessionToken(res))).body).toMatchObject({ email });
        expect((await login(oldPassword)).status).toBe(401);
        expect((await login(password)).status).toBe(204);
        expect(sentEmails.at(-1)).toMatchObject({
            to: email,
            subject: "Sua senha do SaveUp foi alterada",
        });
    });

    it("funciona uma vez só e invalida os outros links da conta", async () => {
        const first = await askForLink();
        const second = await askForLink();

        const statuses = (
            await Promise.all([
                reset({ token: second, password }),
                reset({ token: second, password }),
            ])
        ).map(({ status }) => status);

        expect(statuses.sort()).toEqual([204, 400]);
        expect((await reset({ token: first, password })).status).toBe(400);
    });

    it("recusa link inválido ou expirado", async () => {
        const token = await askForLink();
        await prisma.passwordReset.updateMany({ data: { expiresAt: new Date() } });

        expect((await reset({ token, password })).status).toBe(400);
        expect((await reset({ token: "invalido", password })).status).toBe(400);
        expect((await login(oldPassword)).status).toBe(204);
    });

    it("aplica as regras de senha nova sem gastar o link", async () => {
        const token = await askForLink();
        mockLeakedPasswords(["12345678"]);

        for (const weak of ["curta", "é".repeat(37), "12345678"]) {
            const res = await reset({ token, password: weak });
            expect(res.status).toBe(400);
            expect(res.body.errors[0].path).toBe("password");
        }
        expect((await reset({ token, password })).status).toBe(204);
    });

    it("permite criar uma senha em conta do Google", async () => {
        await prisma.user.updateMany({ data: { password: null, googleId: "google-1" } });

        expect((await reset({ token: await askForLink(), password })).status).toBe(204);

        expect((await login(password)).status).toBe(204);
        expect((await prisma.user.findFirstOrThrow()).googleId).toBe("google-1");
    });
});

it("recusa a sessão de uma conta que não existe mais", async () => {
    await prisma.user.deleteMany();

    expect((await me(session)).status).toBe(401);
});
