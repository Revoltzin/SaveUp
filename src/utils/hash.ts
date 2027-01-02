import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";

const SALT_ROUNDS = 12;

export async function hashPassword(password: string): Promise<string> {
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    return hashedPassword;
}

// Comparar sempre com algum hash faz o login demorar o mesmo com ou sem conta. Sem isso, o tempo
// de resposta revelaria quais e-mails estão cadastrados.
const unusedHash = hashPassword(randomUUID());

export async function comparePassword(
    password: string,
    hashedPassword: string | null,
): Promise<boolean> {
    const isMatch = await bcrypt.compare(password, hashedPassword ?? (await unusedHash));
    return isMatch && hashedPassword !== null;
}
