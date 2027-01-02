import { createHash } from "node:crypto";
import request from "supertest";
import { vi } from "vitest";
import app from "./server";
import { transport } from "../src/services/email.service";

export async function createUserAndLogin(email: string) {
    return sessionToken(
        await registerAndConfirm({ name: "Test User", email, password: "senha12345" }),
    );
}

/** Cadastro completo: pede a conta e abre o link recebido, que já inicia a sessão. */
export async function registerAndConfirm(input: { name: string; email: string; password: string }) {
    await request(app).post("/auth/register").send(input);
    return request(app)
        .post("/auth/confirm")
        .send({ token: lastToken(), password: input.password });
}

interface SentEmail {
    to: string;
    subject: string;
    text: string;
}

export const sentEmails: SentEmail[] = [];

/** Guarda as mensagens em `sentEmails`, para nenhum teste enviar e-mail de verdade. */
export function mockEmails() {
    sentEmails.length = 0;
    return vi.spyOn(transport, "sendMail").mockImplementation((async (email: SentEmail) => {
        sentEmails.push(email);
    }) as never);
}

/** Token do link de confirmação mais recente. */
export function lastToken() {
    const links = sentEmails.map(({ text }) => /\/confirmar#(\S+)/.exec(text)?.[1]);
    return links.filter((token) => token !== undefined).at(-1) ?? "";
}

const realFetch = globalThis.fetch;

/** Responde no lugar do Pwned Passwords, para os testes não dependerem da internet. */
export function mockLeakedPasswords(passwords: string[]) {
    return vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
        const prefix = /^https:\/\/api\.pwnedpasswords\.com\/range\/(.+)$/.exec(String(input))?.[1];
        if (!prefix) return realFetch(input, init);

        const lines = passwords
            .map((password) => createHash("sha1").update(password).digest("hex").toUpperCase())
            .filter((hash) => hash.startsWith(prefix))
            .map((hash) => `${hash.slice(5)}:42`);
        return new Response(["0".repeat(35) + ":0", ...lines].join("\r\n"));
    });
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
