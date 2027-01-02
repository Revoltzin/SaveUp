import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "./server";
import prisma from "../src/lib/prisma";
import { createCategory, createGoal, createTransaction, createUserAndLogin } from "./helpers";

type Method = "get" | "post" | "patch" | "put" | "delete";

function call(token: string, method: Method, path: string, body?: object) {
    const req = request(app)[method](path).set("Authorization", `Bearer ${token}`);
    return body ? req.send(body) : req;
}

function snapshot() {
    return Promise.all([
        prisma.savingsGoal.findMany({ orderBy: { id: "asc" } }),
        prisma.contribution.findMany({ orderBy: { id: "asc" } }),
        prisma.transaction.findMany({ orderBy: { id: "asc" } }),
        prisma.category.findMany({ orderBy: { id: "asc" } }),
        prisma.budget.findMany({ orderBy: { id: "asc" } }),
    ]);
}

describe("Isolamento entre usuários", () => {
    it("ninguém lê, edita nem exclui dados de outra pessoa", async () => {
        const owner = await createUserAndLogin("dona@example.com");
        const stranger = await createUserAndLogin("outra@example.com");

        const goal = await createGoal(owner);
        const contribution = (
            await call(owner, "post", `/goals/${goal}/contributions`, { amount: 50 })
        ).body.id as string;
        const category = await createCategory(owner);
        const transaction = await createTransaction(owner, category);
        await call(owner, "put", `/budgets/${category}`, { amount: 300 });

        // Recursos próprios de quem ataca, para misturar com os da dona.
        const ownGoal = await createGoal(stranger);
        const ownCategory = await createCategory(stranger);
        const ownTransaction = await createTransaction(stranger, ownCategory);
        const before = await snapshot();

        const attempts: [Method, string, object?][] = [
            ["get", `/goals/${goal}`],
            ["patch", `/goals/${goal}`, { name: "Invadida" }],
            ["delete", `/goals/${goal}`],
            ["get", `/goals/${goal}/contributions`],
            ["post", `/goals/${goal}/contributions`, { amount: 1 }],
            ["delete", `/goals/${goal}/contributions/${contribution}`],
            ["delete", `/goals/${ownGoal}/contributions/${contribution}`],
            ["get", `/transactions/${transaction}`],
            ["patch", `/transactions/${transaction}`, { amount: 1 }],
            ["delete", `/transactions/${transaction}`],
            ["patch", `/transactions/${ownTransaction}`, { categoryId: category }],
            [
                "post",
                "/transactions",
                { categoryId: category, amount: 1, type: "EXPENSE", date: "2026-12-10" },
            ],
            ["get", `/categories/${category}`],
            ["patch", `/categories/${category}`, { name: "Invadida" }],
            ["delete", `/categories/${category}`],
            ["put", `/budgets/${category}`, { amount: 1 }],
            ["delete", `/budgets/${category}`],
        ];
        for (const [method, path, body] of attempts) {
            const res = await call(stranger, method, path, body);
            expect(res.status, `${method} ${path}`).toBe(404);
        }
        expect(await snapshot()).toEqual(before);

        const idsIn = async (path: string) =>
            (await call(stranger, "get", path)).body.map((item: { id: string }) => item.id);
        expect(await idsIn("/goals")).toEqual([ownGoal]);
        expect(await idsIn("/transactions")).toEqual([ownTransaction]);
        expect(await idsIn("/transactions?month=2026-12")).toEqual([ownTransaction]);
        expect(await idsIn("/categories")).toEqual([ownCategory]);
        expect(await idsIn("/budgets")).toEqual([]);
        expect((await call(stranger, "get", "/streak")).body.months).toEqual([]);
    });
});
