import { afterAll, beforeAll, describe, it, expect } from "vitest";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import request from "supertest";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import app from "../src/app";
import { createCategory, createGoal, createTransaction, createUserAndLogin } from "./helpers";

let httpServer: Server;
let url: URL;

beforeAll(async () => {
    await new Promise<void>((resolve) => (httpServer = app.listen(0, () => resolve())));
    url = new URL(`http://localhost:${(httpServer.address() as AddressInfo).port}/mcp`);
});

afterAll(() => {
    httpServer.close();
});

async function connect(token: string) {
    const client = new Client({ name: "test", version: "1.0.0" });
    await client.connect(
        new StreamableHTTPClientTransport(url, {
            requestInit: { headers: { Authorization: `Bearer ${token}` } },
        }),
    );

    async function call(name: string, args: Record<string, unknown> = {}) {
        const result = await client.callTool({ name, arguments: args });
        const block = result.content[0];
        const text = block?.type === "text" ? block.text : "";
        return { isError: result.isError === true, text };
    }

    return { client, call };
}

describe("Servidor MCP em /mcp", () => {
    it("rejeita requisição sem token com 401", async () => {
        const res = await request(app)
            .post("/mcp")
            .send({ jsonrpc: "2.0", id: 1, method: "tools/list" });

        expect(res.status).toBe(401);
    });

    it("publica as ferramentas sem aceitar userId e sem edição ou exclusão", async () => {
        const { client } = await connect(await createUserAndLogin("user@example.com"));
        const { tools } = await client.listTools();

        expect(tools.map((tool) => tool.name).sort()).toEqual([
            "add_contribution",
            "create_category",
            "create_goal",
            "create_transaction",
            "get_financial_summary",
            "list_categories",
            "list_goals",
            "list_transactions",
            "simulate_savings",
        ]);
        expect(JSON.stringify(tools)).not.toContain("userId");
    });

    it("resume o período, incluindo o último dia e ignorando o que está fora", async () => {
        const token = await createUserAndLogin("user@example.com");
        const salary = await createCategory(token, { name: "Salário", type: "INCOME" });
        const market = await createCategory(token, { name: "Mercado" });
        await createTransaction(token, salary, {
            amount: 3000,
            type: "INCOME",
            date: "2026-12-01",
        });
        await createTransaction(token, market, { amount: 0.1, date: "2026-12-15" });
        await createTransaction(token, market, { amount: 0.2, date: "2026-12-31" });
        await createTransaction(token, market, { amount: 999, date: "2027-01-01" });

        const { call } = await connect(token);
        const { text } = await call("get_financial_summary", {
            from: "2026-12-01",
            to: "2026-12-31",
        });

        expect(JSON.parse(text)).toMatchObject({
            totalIncome: "3000.00",
            totalExpense: "0.30",
            balance: "2999.70",
            byCategory: [
                { category: "Salário", total: "3000.00" },
                { category: "Mercado", total: "0.30", transactions: 2 },
            ],
        });
    });

    it("registra transação com o tipo da categoria e aporte em meta", async () => {
        const token = await createUserAndLogin("user@example.com");
        const categoryId = await createCategory(token, { name: "Salário", type: "INCOME" });
        const goalId = await createGoal(token, { targetAmount: 1000 });
        const { call } = await connect(token);

        await call("create_transaction", { categoryId, amount: 50, date: "2026-12-10" });
        await call("add_contribution", { goalId, amount: 250 });

        const list = JSON.parse((await call("list_transactions")).text);
        expect(list.transactions).toMatchObject([
            { type: "INCOME", amount: "50.00", date: "2026-12-10" },
        ]);

        const goals = JSON.parse((await call("list_goals")).text);
        expect(goals).toMatchObject([
            { currentAmount: "250.00", remainingAmount: "750.00", progressPercent: "25.0" },
        ]);
    });

    it("isola usuários: não lê nem grava em recursos de outra conta", async () => {
        const tokenA = await createUserAndLogin("userA@example.com");
        const tokenB = await createUserAndLogin("userB@example.com");
        const categoryId = await createCategory(tokenA);
        const goalId = await createGoal(tokenA);
        await createTransaction(tokenA, categoryId);
        const { call } = await connect(tokenB);

        expect(JSON.parse((await call("list_transactions", { categoryId })).text).total).toBe(0);
        expect(JSON.parse((await call("list_goals")).text)).toEqual([]);
        expect(JSON.parse((await call("list_categories")).text)).toEqual([]);
        expect(JSON.parse((await call("get_financial_summary")).text).byCategory).toEqual([]);

        expect(await call("add_contribution", { goalId, amount: 1 })).toEqual({
            isError: true,
            text: "Savings goal not found",
        });
        expect(
            await call("create_transaction", { categoryId, amount: 1, date: "2026-12-10" }),
        ).toEqual({ isError: true, text: "Category not found" });
    });
});
