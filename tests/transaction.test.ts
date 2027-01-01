import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app";
import { createCategory, createTransaction, createUserAndLogin } from "./helpers";

describe("Ciclo de vida completo de uma Transaction", () => {
    it("cria, lista, busca, atualiza e deleta uma transação", async () => {
        const token = await createUserAndLogin("user@example.com");
        const auth = { Authorization: `Bearer ${token}` };
        const categoryId = await createCategory(token);

        const createRes = await request(app)
            .post("/transactions")
            .set(auth)
            .send({ categoryId, amount: 89.9, type: "EXPENSE", date: "2026-12-10" });
        expect(createRes.status).toBe(201);
        expect(createRes.body.amount).toBe("89.9");
        const path = `/transactions/${createRes.body.id}`;

        const listRes = await request(app).get("/transactions").set(auth);
        expect(listRes.status).toBe(200);
        expect(listRes.body).toHaveLength(1);

        const getRes = await request(app).get(path).set(auth);
        expect(getRes.status).toBe(200);

        const updateRes = await request(app).patch(path).set(auth).send({ description: "Feira" });
        expect(updateRes.status).toBe(200);
        expect(updateRes.body.description).toBe("Feira");

        const deleteRes = await request(app).delete(path).set(auth);
        expect(deleteRes.status).toBe(204);

        const afterDeleteRes = await request(app).get(path).set(auth);
        expect(afterDeleteRes.status).toBe(404);
    });

    it("exige autenticação e rejeita valor negativo", async () => {
        const token = await createUserAndLogin("user@example.com");
        const categoryId = await createCategory(token);

        expect((await request(app).get("/transactions")).status).toBe(401);

        const res = await request(app)
            .post("/transactions")
            .set("Authorization", `Bearer ${token}`)
            .send({ categoryId, amount: -1, type: "EXPENSE", date: "2026-12-10" });
        expect(res.status).toBe(400);
    });
});

describe("Proteção contra IDOR entre usuários (Transaction)", () => {
    it("usuário não acessa transação nem usa categoria de outro usuário (404)", async () => {
        const tokenA = await createUserAndLogin("userA@example.com");
        const tokenB = await createUserAndLogin("userB@example.com");
        const authB = { Authorization: `Bearer ${tokenB}` };
        const categoryId = await createCategory(tokenA);
        const path = `/transactions/${await createTransaction(tokenA, categoryId)}`;

        expect((await request(app).get(path).set(authB)).status).toBe(404);
        expect((await request(app).patch(path).set(authB).send({ amount: 1 })).status).toBe(404);
        expect((await request(app).delete(path).set(authB)).status).toBe(404);

        const createRes = await request(app)
            .post("/transactions")
            .set(authB)
            .send({ categoryId, amount: 10, type: "EXPENSE", date: "2026-12-10" });
        expect(createRes.status).toBe(404);
    });
});
