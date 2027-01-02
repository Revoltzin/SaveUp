import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "./server";
import prisma from "../src/lib/prisma";
import { createUserAndLogin } from "./helpers";

const email = "user@example.com";
let token: string;
const update = (body: object) =>
    request(app).patch("/me").set("Authorization", `Bearer ${token}`).send(body);

beforeEach(async () => {
    token = await createUserAndLogin(email);
});

describe("PATCH /me", () => {
    it("muda só o nome de quem pediu", async () => {
        await createUserAndLogin("outra@example.com");

        const res = await update({ name: "  Ana Maria " });

        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({ name: "Ana Maria", email, weeklySummary: false });
        expect(await prisma.user.count({ where: { name: "Ana Maria" } })).toBe(1);
    });

    it("mudar o nome não mexe no resumo semanal", async () => {
        await update({ weeklySummary: true });
        const before = await prisma.user.findFirstOrThrow();

        expect((await update({ name: "Ana" })).body.weeklySummary).toBe(true);

        const after = await prisma.user.findFirstOrThrow();
        expect(after.summaryCheckedAt).toEqual(before.summaryCheckedAt);
    });

    it.each(["A", "   ", "a".repeat(101)])("recusa o nome inválido %#", async (name) => {
        const res = await update({ name });

        expect(res.status).toBe(400);
        expect(res.body.errors[0].path).toBe("name");
    });

    it("não deixa mudar e-mail nem senha", async () => {
        const before = await prisma.user.findFirstOrThrow();

        await update({ email: "nova@example.com", password: "outra-senha-1", id: "x" });

        expect(await prisma.user.findFirstOrThrow()).toEqual(before);
    });
});
