import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app";
import { createCategory, createUserAndLogin } from "./helpers";

function list(token: string) {
    return request(app).get("/budgets").set("Authorization", `Bearer ${token}`);
}

function set(token: string, categoryId: string, amount: unknown) {
    return request(app)
        .put(`/budgets/${categoryId}`)
        .set("Authorization", `Bearer ${token}`)
        .send({ amount });
}

function remove(token: string, categoryId: string) {
    return request(app).delete(`/budgets/${categoryId}`).set("Authorization", `Bearer ${token}`);
}

describe("Limites mensais (Budget)", () => {
    it("define, substitui e remove o limite de uma categoria", async () => {
        const token = await createUserAndLogin("user@example.com");
        const categoryId = await createCategory(token);

        expect((await set(token, categoryId, 800)).status).toBe(200);
        expect((await set(token, categoryId, 950.5)).status).toBe(200);

        const res = await list(token);
        expect(res.status).toBe(200);
        expect(res.body).toHaveLength(1);
        expect(res.body[0]).toMatchObject({ categoryId, amount: "950.5", period: "MONTHLY" });

        expect((await remove(token, categoryId)).status).toBe(204);
        expect((await remove(token, categoryId)).status).toBe(204);
        expect((await list(token)).body).toEqual([]);
    });

    it("mantém um único limite com chamadas simultâneas", async () => {
        const token = await createUserAndLogin("user@example.com");
        const categoryId = await createCategory(token);

        const results = await Promise.all([1, 2, 3].map((n) => set(token, categoryId, n * 100)));

        expect(results.map(({ status }) => status)).toEqual([200, 200, 200]);
        expect((await list(token)).body).toHaveLength(1);
    });

    it("rejeita valores inválidos e categorias de receita", async () => {
        const token = await createUserAndLogin("user@example.com");
        const expense = await createCategory(token);
        const income = await createCategory(token, { type: "INCOME" });

        for (const amount of [0, -10, 0.001, 10_000_000_000, "800", undefined]) {
            expect((await set(token, expense, amount)).status).toBe(400);
        }
        expect((await set(token, income, 800)).status).toBe(400);
        expect((await list(token)).body).toEqual([]);
    });

    it("exige autenticação", async () => {
        expect((await request(app).get("/budgets")).status).toBe(401);
        expect((await request(app).put("/budgets/x").send({ amount: 1 })).status).toBe(401);
        expect((await request(app).delete("/budgets/x")).status).toBe(401);
    });

    it("não deixa ver, alterar nem remover limites de outra pessoa", async () => {
        const tokenA = await createUserAndLogin("userA@example.com");
        const tokenB = await createUserAndLogin("userB@example.com");
        const categoryId = await createCategory(tokenA);
        await set(tokenA, categoryId, 800);

        expect((await list(tokenB)).body).toEqual([]);
        expect((await set(tokenB, categoryId, 1)).status).toBe(404);
        expect((await remove(tokenB, categoryId)).status).toBe(404);
        expect((await list(tokenA)).body[0].amount).toBe("800");
    });
});
