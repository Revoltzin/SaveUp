import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "./server";
import prisma from "../src/lib/prisma";
import {
    createCategory,
    createGoal,
    createTransaction,
    createUserAndLogin,
    daysFromToday,
} from "./helpers";

type Body = Record<string, unknown>;

let token: string;
let goal: string;
let expense: string;
let income: string;
let transaction: string;

beforeEach(async () => {
    token = await createUserAndLogin("user@example.com");
    goal = await createGoal(token);
    expense = await createCategory(token);
    income = await createCategory(token, { name: "Salário", type: "INCOME" });
    transaction = await createTransaction(token, expense);
});

function send(method: "post" | "patch" | "put", path: string, body: Body) {
    return request(app)[method](path).set("Authorization", `Bearer ${token}`).send(body);
}

const postGoal = (body: Body, query = "") =>
    send("post", `/goals${query}`, { name: "Viagem", targetAmount: 1000, ...body });
const patchGoal = (body: Body, query = "") => send("patch", `/goals/${goal}${query}`, body);
const postTransaction = (body: Body) =>
    send("post", "/transactions", {
        categoryId: expense,
        amount: 10,
        type: "EXPENSE",
        date: "2026-12-10",
        ...body,
    });
const patchTransaction = (body: Body) => send("patch", `/transactions/${transaction}`, body);

describe("Valores em dinheiro", () => {
    const writers: [string, number, (amount: unknown) => request.Test][] = [
        ["POST meta", 99_999_999.99, (targetAmount) => postGoal({ targetAmount })],
        ["PATCH meta", 99_999_999.99, (targetAmount) => patchGoal({ targetAmount })],
        [
            "POST aporte",
            99_999_999.99,
            (amount) => send("post", `/goals/${goal}/contributions`, { amount }),
        ],
        ["POST lançamento", 9_999_999_999.99, (amount) => postTransaction({ amount })],
        ["PATCH lançamento", 9_999_999_999.99, (amount) => patchTransaction({ amount })],
        [
            "PUT orçamento",
            9_999_999_999.99,
            (amount) => send("put", `/budgets/${expense}`, { amount }),
        ],
    ];

    it.each(writers)(
        "%s recusa valores fora do limite ou com fração de centavo",
        async (_, max, write) => {
            for (const value of [1e15, max + 0.01, 0.001, 0.009, 10.999, 1000.055, 0, -1, "10"]) {
                const res = await write(value);
                expect(res.status, String(value)).toBe(400);
                expect(res.body.errors[0].message).toBeTruthy();
            }
        },
    );

    it.each(writers)("%s guarda valores válidos sem alterar os centavos", async (_, max, write) => {
        for (const value of [0.01, 0.07, 1.1, 19.99, 1000.05, 4.35, max]) {
            const res = await write(value);
            expect(res.status, String(value)).toBeLessThan(300);
            expect(Number(res.body.targetAmount ?? res.body.amount)).toBe(value);
        }
    });
});

describe("Tipo do lançamento e da categoria", () => {
    it("recusa a combinação errada na criação", async () => {
        expect((await postTransaction({ categoryId: income })).status).toBe(400);
        expect((await postTransaction({ type: "INCOME" })).status).toBe(400);
        expect((await postTransaction({ categoryId: income, type: "INCOME" })).status).toBe(201);
    });

    it("considera os dados já salvos na edição", async () => {
        expect((await patchTransaction({ categoryId: income })).status).toBe(400);
        expect((await patchTransaction({ type: "INCOME" })).status).toBe(400);

        const other = await createCategory(token, { name: "Mercado" });
        expect((await patchTransaction({ categoryId: other })).status).toBe(200);
        expect((await patchTransaction({ type: "EXPENSE" })).status).toBe(200);
        expect((await patchTransaction({ categoryId: income, type: "INCOME" })).status).toBe(200);
    });

    it("não deixa a categoria em uso mudar de tipo", async () => {
        const path = (id: string) => `/categories/${id}`;
        expect((await send("patch", path(expense), { type: "INCOME" })).status).toBe(409);
        expect((await send("patch", path(expense), { type: "EXPENSE" })).status).toBe(200);
        expect((await send("patch", path(income), { type: "EXPENSE" })).status).toBe(200);
    });
});

describe("Datas", () => {
    const invalid = [
        "2027-02-31",
        "2027-02-29",
        "2027-13-01",
        "2027-02-31T10:00:00Z",
        "9999-12-31",
        "1999-12-31",
        "01/02/2027",
        "",
        0,
    ];

    it("recusa dias que não existem ou fora do intervalo", async () => {
        for (const day of invalid) {
            expect((await postTransaction({ date: day })).status, String(day)).toBe(400);
            expect((await patchTransaction({ date: day })).status, String(day)).toBe(400);
            expect((await postGoal({ deadline: day })).status, String(day)).toBe(400);
            expect((await patchGoal({ deadline: day })).status, String(day)).toBe(400);
        }
    });

    it("guarda exatamente o dia enviado", async () => {
        for (const [sent, saved] of [
            ["2028-02-29", "2028-02-29"],
            ["2000-01-01", "2000-01-01"],
            ["2100-12-31", "2100-12-31"],
            ["2027-01-05T00:00:00.000Z", "2027-01-05"],
            ["2027-01-05T23:30:00-03:00", "2027-01-05"],
        ]) {
            const expected = `${saved}T00:00:00.000Z`;
            expect((await postTransaction({ date: sent })).body.date).toBe(expected);
            expect((await patchTransaction({ date: sent })).body.date).toBe(expected);
        }
    });
});

describe("Textos", () => {
    it("limita e limpa o nome da meta", async () => {
        for (const write of [postGoal, patchGoal]) {
            for (const name of ["   ", " a ", "", "a".repeat(81), "a".repeat(5000)]) {
                expect((await write({ name })).status).toBe(400);
            }
            expect((await write({ name: "a".repeat(80) })).status).toBeLessThan(300);
            expect((await write({ name: "  Casa  " })).body.name).toBe("Casa");
        }
    });

    it("limita a descrição do lançamento", async () => {
        for (const write of [postTransaction, patchTransaction]) {
            expect((await write({ description: "a".repeat(121) })).status).toBe(400);
            expect((await write({ description: "a".repeat(120) })).status).toBeLessThan(300);
        }
        expect((await patchTransaction({ description: null })).body.description).toBeNull();
    });
});

describe("Prazo da meta", () => {
    it("precisa ser a partir de amanhã", async () => {
        for (const write of [postGoal, patchGoal]) {
            for (const deadline of ["2020-01-01", daysFromToday(0)]) {
                expect((await write({ deadline })).status).toBe(400);
            }
            expect((await write({ deadline: daysFromToday(1) })).status).toBeLessThan(300);
        }
    });

    it("usa o fuso de quem envia", async () => {
        // Entre estes dois fusos há 25 horas: o dia é sempre diferente.
        const ahead = "Pacific/Kiritimati";
        const behind = "Pacific/Pago_Pago";
        const deadline = daysFromToday(0, ahead);

        for (const write of [postGoal, patchGoal]) {
            expect((await write({ deadline }, `?timeZone=${ahead}`)).status).toBe(400);
            expect((await write({ deadline }, `?timeZone=${behind}`)).status).toBeLessThan(300);
            expect((await write({ deadline }, "?timeZone=Lugar/Nenhum")).status).toBe(400);
        }
    });

    it("deixa editar uma meta vencida sem mudar o prazo", async () => {
        await prisma.savingsGoal.update({
            where: { id: goal },
            data: { deadline: new Date("2020-01-01") },
        });

        expect((await patchGoal({ name: "Novo nome" })).status).toBe(200);
        expect((await patchGoal({ name: "Outro", deadline: "2020-01-01" })).status).toBe(200);
        expect((await patchGoal({ deadline: "2020-01-02" })).status).toBe(400);
        expect((await patchGoal({ deadline: null })).body.deadline).toBeNull();
    });
});

describe("Campos controlados pelo servidor", () => {
    it("ignora userId, currentAmount e createdAt enviados pelo cliente", async () => {
        const forged = { userId: "outra", currentAmount: 999, createdAt: "2001-01-01" };

        for (const res of [await postGoal(forged), await patchGoal(forged)]) {
            expect(res.status).toBeLessThan(300);
            expect(res.body.userId).not.toBe("outra");
            expect(res.body.currentAmount).toBe("0");
            expect(res.body.createdAt).not.toContain("2001");
        }
    });
});

describe("GET /transactions?month=", () => {
    const list = (query: string) =>
        request(app).get(`/transactions${query}`).set("Authorization", `Bearer ${token}`);

    it("traz só o mês pedido, do primeiro ao último dia", async () => {
        for (const date of ["2026-11-30", "2026-12-01", "2026-12-31", "2027-01-01"]) {
            await createTransaction(token, expense, { date });
        }

        const days = (await list("?month=2026-12")).body.map((item: { date: string }) =>
            item.date.slice(0, 10),
        );
        // O dia 10 vem do lançamento criado antes de cada teste.
        expect(days).toEqual(["2026-12-31", "2026-12-10", "2026-12-01"]);
        expect((await list("?month=2027-02")).body).toEqual([]);
        expect((await list("")).body).toHaveLength(5);
    });

    it("recusa meses inválidos", async () => {
        for (const month of ["2026-13", "2026-1", "dezembro", "", "1999-12"]) {
            expect((await list(`?month=${month}`)).status, month).toBe(400);
        }
    });
});
