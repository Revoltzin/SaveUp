import { createHash } from "node:crypto";

const TIMEOUT_MS = 2000;

/**
 * Procura a senha na lista de senhas vazadas do Have I Been Pwned, que também cobre as mais comuns.
 * Só os 5 primeiros caracteres do hash saem daqui; a comparação com o restante é feita aqui.
 *
 * Se o serviço não responder, a senha é aceita: uma falha externa não deve impedir cadastros.
 */
export async function isLeakedPassword(password: string): Promise<boolean> {
    const hash = createHash("sha1").update(password).digest("hex").toUpperCase();
    const suffix = hash.slice(5);

    try {
        const res = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, {
            // Completa a resposta com linhas de contagem 0, para o tamanho não revelar o prefixo.
            headers: { "Add-Padding": "true" },
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (!res.ok) throw new Error(`status ${res.status}`);

        return (await res.text()).split("\n").some((line) => {
            const [lineSuffix, count] = line.trim().split(":");
            return lineSuffix === suffix && Number(count) > 0;
        });
    } catch (cause) {
        console.warn(
            "[leaked-password] check skipped:",
            cause instanceof Error ? cause.message : "unknown error",
        );
        return false;
    }
}
