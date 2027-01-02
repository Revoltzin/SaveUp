import { createHash, randomBytes } from "node:crypto";

const LINK_LIFETIME = 60 * 60 * 1000; // 1 hora

// O token tem 256 bits aleatórios: um hash rápido basta para o banco não guardar o link.
export function hashToken(token: string) {
    return createHash("sha256").update(token).digest("hex");
}

/** Token de um link enviado por e-mail, e o que guardar dele no banco. */
export function createLinkToken() {
    const token = randomBytes(32).toString("base64url");
    return {
        token,
        data: { tokenHash: hashToken(token), expiresAt: new Date(Date.now() + LINK_LIFETIME) },
    };
}
