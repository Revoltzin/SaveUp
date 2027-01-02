import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "./server";
import prisma from "../src/lib/prisma";
import {
    createCategory,
    createGoal,
    createTransaction,
    createUserAndLogin,
    sentEmails,
} from "./helpers";

const email = "user@example.com";
const password = "senha12345";
let token: string;

const asUser = (session: string) => ({ Authorization: `Bearer ${session}` });
const remove = (body: object, session = token) =>
    request(app).post("/me/delete").set(asUser(session)).send(body);

/** Linhas de cada tabela do banco, inclusive das que forem criadas no futuro. */
async function countRows() {
    const tables = await prisma.$queryRaw<{ name: string }[]>`
        SELECT table_name AS name FROM information_schema.tables
        WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
          AND table_name <> '_prisma_migrations'`;
    const counts: Record<string, number> = {};
    for (const { name } of tables) {
        const [row] = await prisma.$queryRawUnsafe<{ total: number }[]>(
            `SELECT count(*)::int AS total FROM "${name}"`,
        );
        counts[name] = row!.total;
    }
    return counts;
}

/** Uma linha em cada tabela, todas da mesma pessoa. */
async function fillAccount(session: string, owner: string) {
    const goalId = await createGoal(session);
    await request(app)
        .post(`/goals/${goalId}/contributions`)
        .set(asUser(session))
        .send({ amount: 10 });
    const categoryId = await createCategory(session);
    await createTransaction(session, categoryId);
    await request(app).put(`/budgets/${categoryId}`).set(asUser(session)).send({ amount: 500 });

    const user = await prisma.user.findUniqueOrThrow({ where: { email: owner } });
    const link = { tokenHash: `hash-${owner}`, expiresAt: new Date(Date.now() + 60_000) };
    await prisma.passwordReset.create({ data: { userId: user.id, ...link } });
    await prisma.pendingRegistration.create({
        data: { name: "Antigo", email: owner, password: "hash", ...link },
    });
}

beforeEach(async () => {
    token = await createUserAndLogin(email);
});

describe("POST /me/delete", () => {
    it("apaga tudo da conta, em todas as tabelas, e nada de outra pessoa", async () => {
        const other = "outra@example.com";
        const otherToken = await createUserAndLogin(other);
        await fillAccount(otherToken, other);
        const onlyOther = await countRows();
        // A conta a excluir já existe, ainda vazia.
        onlyOther.User = 1;
        await fillAccount(token, email);

        const before = await countRows();
        // Se falhar aqui, uma tabela nova precisa entrar em fillAccount e em deleteAccount.
        for (const [table, total] of Object.entries(before)) {
            expect(total, `tabela ${table} sem dados no teste`).toBe(2);
        }

        expect((await remove({ password })).status).toBe(204);

        expect(await countRows()).toEqual(onlyOther);
        expect((await request(app).get("/goals").set(asUser(otherToken))).body).toHaveLength(1);
    });

    it("encerra todas as sessões, avisa por e-mail e libera o endereço", async () => {
        sentEmails.length = 0;

        const res = await remove({ password });

        expect(res.get("Set-Cookie")?.join()).toMatch(/saveup_session=;/);
        expect((await request(app).get("/me").set(asUser(token))).status).toBe(401);
        expect((await request(app).post("/auth/login").send({ email, password })).status).toBe(401);
        expect(sentEmails).toEqual([
            expect.objectContaining({ to: email, subject: "Sua conta do SaveUp foi excluída" }),
        ]);

        const again = await createUserAndLogin(email);
        expect((await request(app).get("/goals").set(asUser(again))).body).toEqual([]);
    });

    it("não apaga nada sem a senha certa", async () => {
        await fillAccount(token, email);
        const before = await countRows();

        for (const body of [{}, { password: "errada" }, { email }]) {
            expect((await remove(body)).status).toBe(403);
        }
        expect((await request(app).post("/me/delete").send({ password })).status).toBe(401);

        expect(await countRows()).toEqual(before);
    });

    it("pede o e-mail em contas só do Google", async () => {
        await prisma.user.updateMany({ data: { password: null, googleId: "google-1" } });
        const me = await request(app).get("/me").set(asUser(token));
        expect(me.body.hasPassword).toBe(false);

        expect((await remove({})).status).toBe(403);
        expect((await remove({ email: "outro@example.com" })).status).toBe(403);
        expect((await remove({ email: " USER@example.com " })).status).toBe(204);
        expect(await prisma.user.count()).toBe(0);
    });
});
