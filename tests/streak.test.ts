import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app";
import prisma from "../src/lib/prisma";
import { createGoal, createUserAndLogin } from "./helpers";

function getStreak(token: string, timeZone = "UTC") {
    return request(app).get("/streak").query({ timeZone }).set("Authorization", `Bearer ${token}`);
}

/** Dia 15 (ou hoje, no mês atual), para não depender do fuso. */
function monthsAgo(count: number) {
    const now = new Date();
    return count === 0
        ? now
        : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - count, 15, 12));
}

async function contribute(goalId: string, dates: Date[]) {
    await prisma.contribution.createMany({
        data: dates.map((createdAt) => ({ goalId, amount: 10, createdAt })),
    });
}

describe("GET /streak", () => {
    it("começa zerada", async () => {
        const token = await createUserAndLogin("user@example.com");

        const res = await getStreak(token);

        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({
            current: 0,
            best: 0,
            savedThisMonth: false,
            months: [],
        });
    });

    it("soma as metas e conta cada mês uma vez", async () => {
        const token = await createUserAndLogin("user@example.com");
        await contribute(await createGoal(token), [monthsAgo(0), monthsAgo(0), monthsAgo(2)]);
        await contribute(await createGoal(token), [monthsAgo(1)]);

        const res = await getStreak(token);

        expect(res.body).toMatchObject({ current: 3, best: 3, savedThisMonth: true });
        expect(res.body.months).toHaveLength(3);
    });

    it("mantém a sequência enquanto o mês atual não termina", async () => {
        const token = await createUserAndLogin("user@example.com");
        await contribute(await createGoal(token), [monthsAgo(1), monthsAgo(2)]);

        const res = await getStreak(token);

        expect(res.body).toMatchObject({ current: 2, best: 2, savedThisMonth: false });
    });

    it("zera depois de um mês sem guardar, mas mantém o recorde", async () => {
        const token = await createUserAndLogin("user@example.com");
        // 13 meses seguidos sempre atravessam uma virada de ano.
        const run = Array.from({ length: 13 }, (_, i) => monthsAgo(i + 2));
        await contribute(await createGoal(token), run);

        expect((await getStreak(token)).body).toMatchObject({ current: 0, best: 13 });
    });

    it("usa o fuso informado para decidir o mês", async () => {
        const token = await createUserAndLogin("user@example.com");
        await contribute(await createGoal(token), [new Date("2026-01-01T02:00:00Z")]);

        expect((await getStreak(token, "UTC")).body.months).toEqual(["2026-01"]);
        expect((await getStreak(token, "America/Sao_Paulo")).body.months).toEqual(["2025-12"]);
        expect((await getStreak(token, "Lugar/Nenhum")).status).toBe(400);
    });

    it("exige autenticação e ignora aportes de outras pessoas", async () => {
        const tokenA = await createUserAndLogin("userA@example.com");
        const tokenB = await createUserAndLogin("userB@example.com");
        await contribute(await createGoal(tokenA), [monthsAgo(0)]);

        expect((await request(app).get("/streak")).status).toBe(401);
        expect((await getStreak(tokenB)).body.months).toEqual([]);
    });
});
