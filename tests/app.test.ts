import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import express from "express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "./server";
import { serveWeb } from "../src/middlewares/serveWeb";

describe("Requisições inválidas", () => {
    it("responde 400 para JSON malformado e 413 para corpo grande demais", async () => {
        const send = (body: string) =>
            request(app).post("/auth/login").set("Content-Type", "application/json").send(body);

        expect((await send('{"email":')).status).toBe(400);
        expect((await send(JSON.stringify({ email: "a".repeat(200_000) }))).status).toBe(413);
    });
});

describe("Endereços e cabeçalhos", () => {
    it("atende a API também em /api", async () => {
        expect((await request(app).get("/api/me")).status).toBe(401);
    });

    it("envia os cabeçalhos de segurança", async () => {
        const { headers } = await request(app).get("/health");

        expect(headers["content-security-policy"]).toContain("default-src 'self'");
        expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
        expect(headers["x-content-type-options"]).toBe("nosniff");
        expect(headers["x-powered-by"]).toBeUndefined();
    });
});

describe("Entrega do site", () => {
    const directory = mkdtempSync(path.join(tmpdir(), "saveup-web-"));
    const site = createServer(express().use(serveWeb(directory)));

    beforeAll(async () => {
        await new Promise<void>((resolve) => site.listen(0, "127.0.0.1", resolve));
        mkdirSync(path.join(directory, "assets"));
        writeFileSync(path.join(directory, "index.html"), "<h1>SaveUp</h1>");
        writeFileSync(path.join(directory, "assets/app-123.js"), "1");
    });

    afterAll(() => {
        site.close();
        rmSync(directory, { recursive: true });
    });

    it("entrega a página em qualquer rota do site, sem guardá-la em cache", async () => {
        for (const url of ["/", "/inicio", "/metas/abc"]) {
            const res = await request(site).get(url);
            expect(res.status).toBe(200);
            expect(res.text).toContain("SaveUp");
            expect(res.headers["cache-control"]).toBe("no-cache");
        }
    });

    it("guarda em cache os arquivos com hash", async () => {
        const res = await request(site).get("/assets/app-123.js");

        expect(res.status).toBe(200);
        expect(res.headers["cache-control"]).toContain("immutable");
    });

    it("não responde com a página para a API nem para arquivos que não existem", async () => {
        for (const url of ["/api/nada", "/assets/velho.js", "/nada.png"]) {
            expect((await request(site).get(url)).status).toBe(404);
        }
    });
});
