import request from "supertest";
import app from "./server";

export async function createUserAndLogin(email: string) {
    await request(app).post("/auth/register").send({
        name: "Test User",
        email,
        password: "senha12345",
    });

    const loginRes = await request(app).post("/auth/login").send({
        email,
        password: "senha12345",
    });

    return sessionToken(loginRes);
}

/** O login entrega o JWT só no cookie httpOnly. */
export function sessionToken(res: request.Response) {
    const cookies = res.get("Set-Cookie") ?? [];
    return /saveup_session=([^;]+)/.exec(cookies.join("\n"))?.[1] ?? "";
}

/** Dia AAAA-MM-DD, contado a partir de hoje no fuso informado. */
export function daysFromToday(days: number, timeZone = "America/Sao_Paulo") {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

export async function createGoal(token: string, overrides: Record<string, unknown> = {}) {
    const res = await request(app)
        .post("/goals")
        .set("Authorization", `Bearer ${token}`)
        .send({ name: "Meta", targetAmount: 1000, ...overrides });

    return res.body.id as string;
}

export async function createCategory(token: string, overrides: Record<string, unknown> = {}) {
    const res = await request(app)
        .post("/categories")
        .set("Authorization", `Bearer ${token}`)
        .send({ name: "Categoria", type: "EXPENSE", ...overrides });

    return res.body.id as string;
}

export async function createTransaction(
    token: string,
    categoryId: string,
    overrides: Record<string, unknown> = {},
) {
    const res = await request(app)
        .post("/transactions")
        .set("Authorization", `Bearer ${token}`)
        .send({ categoryId, amount: 100, type: "EXPENSE", date: "2026-12-10", ...overrides });

    return res.body.id as string;
}
