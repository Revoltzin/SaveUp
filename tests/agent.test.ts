import { afterAll, beforeAll, beforeEach, describe, it, expect } from "vitest";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import request from "supertest";
import app from "./server";
import { createCategory, createTransaction, createUserAndLogin } from "./helpers";

// Um servidor local faz o papel da API da Anthropic: o SDK, o loop do agente e o
// cliente MCP rodam de verdade, e só as respostas do modelo são roteirizadas.
interface FakeReply {
    status?: number;
    stop_reason?: string;
    content?: unknown[];
}

interface SentRequest {
    messages: { role: string; content: unknown }[];
    tools: { name: string }[];
}

let fakeApi: Server;
let replies: FakeReply[] = [];
let sent: SentRequest[] = [];

beforeAll(async () => {
    fakeApi = createServer((req, res) => {
        let body = "";
        req.on("data", (chunk) => (body += chunk));
        req.on("end", () => {
            sent.push(JSON.parse(body));
            const { status = 200, stop_reason = "end_turn", content = [] } = replies.shift() ?? {};
            res.writeHead(status, { "content-type": "application/json" });
            res.end(
                JSON.stringify(
                    status === 200
                        ? {
                              id: `msg_${sent.length}`,
                              type: "message",
                              role: "assistant",
                              model: "claude-opus-5-6",
                              content,
                              stop_reason,
                              stop_sequence: null,
                              usage: { input_tokens: 1, output_tokens: 1 },
                          }
                        : { type: "error", error: { type: "api_error", message: "segredo" } },
                ),
            );
        });
    });
    await new Promise<void>((resolve) => fakeApi.listen(0, "127.0.0.1", resolve));
    process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(fakeApi.address() as AddressInfo).port}`;
    process.env.ANTHROPIC_API_KEY = "test-key";
});

afterAll(() => {
    fakeApi.close();
});

beforeEach(() => {
    replies = [];
    sent = [];
});

function chat(token: string, body: Record<string, unknown>) {
    return request(app).post("/agent/chat").set("Authorization", `Bearer ${token}`).send(body);
}

describe("POST /agent/chat", () => {
    it("consulta os dados do próprio usuário via MCP e devolve a resposta", async () => {
        const token = await createUserAndLogin("user@example.com");
        const other = await createUserAndLogin("other@example.com");
        await createTransaction(token, await createCategory(token, { name: "Mercado" }), {
            amount: 420,
        });
        await createTransaction(other, await createCategory(other, { name: "Segredo" }));

        replies = [
            {
                stop_reason: "tool_use",
                content: [
                    { type: "tool_use", id: "toolu_1", name: "get_financial_summary", input: {} },
                ],
            },
            { content: [{ type: "text", text: "Você gastou R$ 420,00 no mercado." }] },
        ];

        const res = await chat(token, {
            message: "E no total?",
            history: [
                { role: "user", content: "Oi" },
                { role: "assistant", content: "Olá!" },
            ],
        });

        expect(res.status).toBe(200);
        expect(res.body).toEqual({
            reply: "Você gastou R$ 420,00 no mercado.",
            toolsUsed: ["get_financial_summary"],
        });

        expect(sent).toHaveLength(2);
        expect(sent[0]?.tools).toHaveLength(9);
        expect(sent[0]?.messages.map((m) => m.role)).toEqual(["user", "assistant", "user"]);

        const toolResult = JSON.stringify(sent[1]?.messages.at(-1));
        expect(toolResult).toContain("Mercado");
        expect(toolResult).toContain("420.00");
        expect(toolResult).not.toContain("Segredo");
    });

    it("não executa ferramenta de uma resposta cortada", async () => {
        const token = await createUserAndLogin("user@example.com");
        replies = [
            {
                stop_reason: "max_tokens",
                content: [
                    {
                        type: "tool_use",
                        id: "toolu_1",
                        name: "create_category",
                        input: { name: "Cortada", type: "EXPENSE" },
                    },
                ],
            },
        ];

        expect((await chat(token, { message: "Oi" })).status).toBe(502);

        const categories = await request(app)
            .get("/categories")
            .set("Authorization", `Bearer ${token}`);
        expect(categories.body).toEqual([]);
    });

    it("responde com recusa educada quando o modelo recusa", async () => {
        const token = await createUserAndLogin("user@example.com");
        replies = [{ stop_reason: "refusal" }];

        const res = await chat(token, { message: "Oi" });

        expect(res.status).toBe(200);
        expect(res.body.reply).toBe("Não consigo ajudar com esse pedido.");
    });

    it("traduz falhas da API de IA sem vazar detalhes", async () => {
        const token = await createUserAndLogin("user@example.com");

        replies = [{ status: 401 }];
        const unauthorized = await chat(token, { message: "Oi" });
        expect(unauthorized.status).toBe(503);

        replies = [{ status: 400 }];
        const broken = await chat(token, { message: "Oi" });
        expect(broken.status).toBe(502);
        expect(JSON.stringify(broken.body)).not.toContain("segredo");
    });

    it("exige autenticação e valida o corpo", async () => {
        const token = await createUserAndLogin("user@example.com");

        expect((await request(app).post("/agent/chat").send({ message: "Oi" })).status).toBe(401);
        expect((await chat(token, { message: " " })).status).toBe(400);
        expect(
            (await chat(token, { message: "Oi", history: [{ role: "assistant", content: "x" }] }))
                .status,
        ).toBe(400);
        expect(sent).toHaveLength(0);
    });
});
