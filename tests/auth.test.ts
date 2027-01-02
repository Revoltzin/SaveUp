import bcrypt from "bcrypt";
import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import app from "./server";

const credentials = {
    name: "Jane Doe",
    email: "jane@example.com",
    password: "senha12345",
};

describe("POST /auth/register", () => {
    it("cria um usuário e nunca devolve a senha", async () => {
        const res = await request(app).post("/auth/register").send(credentials);

        expect(res.status).toBe(201);
        expect(res.body).toMatchObject({
            name: credentials.name,
            email: credentials.email,
        });
        expect(res.body).not.toHaveProperty("password");
    });

    it("rejeita email duplicado com 409", async () => {
        await request(app).post("/auth/register").send(credentials);

        const res = await request(app).post("/auth/register").send(credentials);

        expect(res.status).toBe(409);
    });

    it("rejeita input inválido com 400", async () => {
        const res = await request(app).post("/auth/register").send({
            name: "J",
            email: "not-an-email",
            password: "123",
        });

        expect(res.status).toBe(400);
        expect(res.body.message).toBe("Validation error");
    });
});

describe("POST /auth/login", () => {
    it("abre a sessão só no cookie httpOnly, sem token no corpo", async () => {
        await request(app).post("/auth/register").send(credentials);

        const res = await request(app).post("/auth/login").send({
            email: credentials.email,
            password: credentials.password,
        });

        expect(res.status).toBe(204);
        expect(res.text).toBe("");
        expect(res.get("Set-Cookie")?.join()).toMatch(/saveup_session=[^;]+;.*HttpOnly/);
    });

    it("rejeita senha errada com 401", async () => {
        await request(app).post("/auth/register").send(credentials);

        const res = await request(app).post("/auth/login").send({
            email: credentials.email,
            password: "senha-errada",
        });

        expect(res.status).toBe(401);
    });

    it("rejeita email inexistente com 401", async () => {
        const res = await request(app).post("/auth/login").send({
            email: "ninguem@example.com",
            password: "qualquer-coisa",
        });

        expect(res.status).toBe(401);
    });

    it("compara a senha mesmo sem conta, para o tempo não revelar quem tem cadastro", async () => {
        const compare = vi.spyOn(bcrypt, "compare");

        const res = await request(app)
            .post("/auth/login")
            .send({ email: "ninguem@example.com", password: "qualquer-coisa" });

        expect(res.body.message).toBe("Invalid credentials");
        expect(compare).toHaveBeenCalledOnce();
        compare.mockRestore();
    });
});
