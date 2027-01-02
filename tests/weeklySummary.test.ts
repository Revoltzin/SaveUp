import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import app from "./server";
import env from "../src/config/env";
import prisma from "../src/lib/prisma";
import {
    lastSendTime,
    sendPendingSummaries,
    unsubscribeToken,
} from "../src/services/weeklySummary.service";
import {
    createCategory,
    createGoal,
    createTransaction,
    createUserAndLogin,
    daysFromToday,
    mockEmails,
    sentEmails,
} from "./helpers";

const email = "user@example.com";
let token: string;
let userId: string;

const setSummary = (weeklySummary: unknown) =>
    request(app).patch("/me").set("Authorization", `Bearer ${token}`).send({ weeklySummary });

const makeDue = () =>
    prisma.user.updateMany({ data: { weeklySummary: true, summaryCheckedAt: null } });

beforeEach(async () => {
    token = await createUserAndLogin(email);
    userId = (await prisma.user.findFirstOrThrow()).id;
    sentEmails.length = 0;
});

describe("lastSendTime", () => {
    it.each([
        ["segunda antes das 8h", "2027-01-04T10:59:00Z", "2026-12-28T11:00:00.000Z"],
        ["segunda às 8h", "2027-01-04T11:00:00Z", "2027-01-04T11:00:00.000Z"],
        // No Brasil ainda é domingo.
        ["segunda só em UTC", "2027-01-11T01:00:00Z", "2027-01-04T11:00:00.000Z"],
    ])("%s", (_label, now, expected) => {
        expect(lastSendTime(new Date(now)).toISOString()).toBe(expected);
    });
});

describe("preferência", () => {
    it("começa desligada, pode ser ligada e recusa valor inválido", async () => {
        const me = await request(app).get("/me").set("Authorization", `Bearer ${token}`);
        expect(me.body.weeklySummary).toBe(false);

        const res = await setSummary(true);
        expect(res.body).toMatchObject({ email, weeklySummary: true });
        expect(res.body).not.toHaveProperty("password");
        expect(res.body).not.toHaveProperty("summaryCheckedAt");

        expect((await setSummary("sim")).status).toBe(400);
        expect((await request(app).patch("/me").send({ weeklySummary: true })).status).toBe(401);
    });

    it("quem ativa recebe só a partir da segunda seguinte", async () => {
        await createGoal(token);
        await setSummary(true);

        await sendPendingSummaries();
        expect(sentEmails).toHaveLength(0);

        await sendPendingSummaries(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
        expect(sentEmails).toHaveLength(1);
    });
});

describe("envio", () => {
    it("lista os lembretes por urgência, sem valores em dinheiro", async () => {
        await createGoal(token, { name: "Viagem", deadline: daysFromToday(5) });
        await createGoal(token, { name: "Casa", deadline: daysFromToday(300) });
        const categoryId = await createCategory(token, { name: "Mercado" });
        await request(app)
            .put(`/budgets/${categoryId}`)
            .set("Authorization", `Bearer ${token}`)
            .send({ amount: 500 });
        await createTransaction(token, categoryId, { amount: 620, date: daysFromToday(0) });
        await makeDue();

        await sendPendingSummaries();

        expect(sentEmails).toHaveLength(1);
        expect(sentEmails[0]!.to).toBe(email);
        const text = sentEmails[0]!.text;
        const items = text.split("\n").filter((line) => line.startsWith("- "));
        expect(items).toEqual([
            "- Faltam 5 dias para o prazo de Viagem",
            expect.stringMatching(/^- Mercado passou do limite de /),
            expect.stringMatching(/^- Lembre-se de Casa em /),
        ]);
        expect(text).not.toMatch(/R\$|620|500|1000/);
        expect(text).toContain(`/cancelar-resumo#${unsubscribeToken(userId)}`);
    });

    it("não repete na mesma semana, nem com duas verificações simultâneas", async () => {
        await createGoal(token);
        await makeDue();

        await Promise.all([sendPendingSummaries(), sendPendingSummaries()]);
        await sendPendingSummaries();

        expect(sentEmails).toHaveLength(1);
    });

    it("não envia sem lembretes, sem ativação, nem dados de outra pessoa", async () => {
        const other = await createUserAndLogin("outra@example.com");
        await createGoal(other, { name: "Meta alheia" });
        sentEmails.length = 0;
        await prisma.user.update({ where: { id: userId }, data: { weeklySummary: true } });

        await sendPendingSummaries();

        expect(sentEmails).toHaveLength(0);
    });

    describe("falhas", () => {
        beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
        afterEach(() => vi.restoreAllMocks());

        it.each([
            ["tenta de novo se não houve conexão", "EDNS", 1],
            ["não insiste em um endereço recusado", "EENVELOPE", 0],
        ])("%s", async (_label, code, retried) => {
            await createGoal(token);
            await makeDue();
            mockEmails().mockRejectedValueOnce(Object.assign(new Error(email), { code }));

            await sendPendingSummaries();
            expect(sentEmails).toHaveLength(0);
            await sendPendingSummaries();
            expect(sentEmails).toHaveLength(retried);
            expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(email);
        });
    });
});

describe("POST /summary/unsubscribe", () => {
    const cancel = (value: string) =>
        request(app).post("/summary/unsubscribe").query({ token: value });
    const isEnabled = async () => (await prisma.user.findFirstOrThrow()).weeklySummary;

    it("cancela sem sessão, também no formato do botão do Gmail", async () => {
        await makeDue();

        const res = await cancel(unsubscribeToken(userId))
            .type("form")
            .send({ "List-Unsubscribe": "One-Click" });

        expect(res.status).toBe(204);
        expect(await isEnabled()).toBe(false);
    });

    it("recusa link alterado, e o link não serve de sessão", async () => {
        await makeDue();
        const valid = unsubscribeToken(userId);

        for (const bad of ["x", userId, `${userId}.`, `outro.${valid.split(".")[1]}`]) {
            expect((await cancel(bad)).status).toBe(400);
        }
        expect(await isEnabled()).toBe(true);
        const me = await request(app).get("/me").set("Authorization", `Bearer ${valid}`);
        expect(me.status).toBe(401);
    });

    it("oferece o cancelamento do Gmail só com HTTPS", async () => {
        const webUrl = env.WEB_URL;
        await createGoal(token);
        try {
            env.WEB_URL = "https://saveup.example.com";
            await makeDue();
            await sendPendingSummaries();
        } finally {
            env.WEB_URL = webUrl;
        }
        expect(sentEmails[0]).toMatchObject({
            headers: { "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        });
    });
});
