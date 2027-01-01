import Anthropic from "@anthropic-ai/sdk";
import { mcpTools, type MCPClientLike } from "@anthropic-ai/sdk/helpers/beta/mcp";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { AGENT_INSTRUCTIONS } from "../agent/prompt";
import env from "../config/env";
import AppError from "../errors/AppError";
import { createMcpServer } from "../mcp/server";
import { todayInBrazil } from "../utils/date";

interface ChatInput {
    userId: string;
    message: string;
    history: { role: "user" | "assistant"; content: string }[];
}

const MAX_ITERATIONS = 10;

// Abre um cliente MCP em memória contra o mesmo servidor exposto em /mcp, para
// que o agente e clientes externos usem exatamente as mesmas ferramentas.
async function withMcpClient<T>(userId: string, run: (client: Client) => Promise<T>) {
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const server = createMcpServer(userId);
    const client = new Client({ name: "saveup-agent", version: "1.0.0" });

    try {
        await server.connect(serverTransport);
        await client.connect(clientTransport);
        return await run(client);
    } finally {
        await client.close();
        await server.close();
    }
}

function toAppError(error: unknown) {
    if (error instanceof Anthropic.RateLimitError) {
        return new AppError(503, "AI agent is busy, try again shortly");
    }
    if (error instanceof Anthropic.AuthenticationError) {
        return new AppError(503, "AI agent is not configured");
    }
    if (error instanceof Anthropic.APIError) {
        return new AppError(502, "AI agent is unavailable");
    }
    // Sem nenhuma credencial o SDK falha antes de enviar a requisição.
    if (error instanceof Anthropic.AnthropicError) {
        return new AppError(503, "AI agent is not configured");
    }
    return error;
}

export async function chat({ userId, message, history }: ChatInput) {
    return withMcpClient(userId, async (mcpClient) => {
        const { tools } = await mcpClient.listTools();
        const toolsUsed: string[] = [];

        try {
            const runner = new Anthropic().beta.messages.toolRunner({
                model: env.AGENT_MODEL,
                max_tokens: 16000,
                max_iterations: MAX_ITERATIONS,
                output_config: { effort: "medium" },
                cache_control: { type: "ephemeral" },
                // Se o modelo recusar por engano, a API tenta outro. Exige `thread: false`.
                betas: ["server-side-fallback-2026-07-01"],
                fallbacks: "default",
                thread: false,
                system: `${AGENT_INSTRUCTIONS}\n\nHoje é ${todayInBrazil()}.`,
                tools: mcpTools(tools, mcpClient as MCPClientLike),
                messages: [...history, { role: "user", content: message }],
            });

            let last: Anthropic.Beta.BetaMessage | undefined;
            for await (const turn of runner) {
                last = turn;
                for (const block of turn.content) {
                    if (block.type === "tool_use") toolsUsed.push(block.name);
                }
            }

            if (last?.stop_reason === "refusal") {
                return { reply: "Não consigo ajudar com esse pedido.", toolsUsed };
            }

            const reply = (last?.content ?? [])
                .flatMap((block) => (block.type === "text" ? [block.text] : []))
                .join("")
                .trim();

            if (last?.stop_reason !== "end_turn" || !reply) {
                console.error(`[agent] stopped early: ${last?.stop_reason}`);
                throw new AppError(502, "AI agent could not finish the answer");
            }

            return { reply, toolsUsed };
        } catch (error) {
            const mapped = toAppError(error);
            if (mapped !== error) console.error(error);
            throw mapped;
        }
    });
}
