import { ApiError, patch, post, request } from "./api";
import { MAX_NAME, MAX_PASSWORD_BYTES, MIN_NAME, MIN_PASSWORD } from "./limits";

export interface User {
    id: string;
    name: string;
    email: string;
    /** Falso em contas criadas pelo Google que ainda não têm senha. */
    hasPassword: boolean;
    /** Recebe os lembretes por e-mail às segundas-feiras. */
    weeklySummary: boolean;
}

export function registerUser(input: { name: string; email: string; password: string }) {
    // A resposta é a mesma, exista ou não uma conta: os próximos passos vão por e-mail.
    return post<unknown>("/auth/register", input);
}

/** Cria a conta e abre a sessão. Exige a senha do cadastro, além do link. */
export function confirmEmail(input: { token: string; password: string }) {
    return post<null>("/auth/confirm", input);
}

export function resendConfirmation(input: { email: string; password: string }) {
    return post<unknown>("/auth/confirm/resend", input);
}

export function loginUser(input: { email: string; password: string }) {
    // A sessão fica em um cookie httpOnly, que o código da página não consegue ler.
    return post<null>("/auth/login", input);
}

/** A resposta é a mesma, exista ou não uma conta. */
export function forgotPassword(email: string) {
    return post<unknown>("/auth/password/forgot", { email });
}

/** Troca a senha e abre a sessão. */
export function resetPassword(input: { token: string; password: string }) {
    return post<null>("/auth/password/reset", input);
}

export function logoutUser() {
    return post<null>("/auth/logout");
}

export function getCurrentUser() {
    return request<User>("/me");
}

export function updateName(name: string) {
    return patch<User>("/me", { name });
}

/** Apaga a conta e todos os dados. Pede a senha ou, sem senha, o e-mail. */
export function deleteAccount(confirmation: { password: string } | { email: string }) {
    return post<null>("/me/delete", confirmation);
}

export function setWeeklySummary(weeklySummary: boolean) {
    return patch<User>("/me", { weeklySummary });
}

/** Usa o link do e-mail, sem precisar de sessão. */
export function cancelWeeklySummary(token: string) {
    return post<null>(`/summary/unsubscribe?token=${encodeURIComponent(token)}`);
}

/** Não falha sem sessão, para páginas que servem a quem entrou e a quem não entrou. */
export async function hasSession() {
    try {
        await getCurrentUser();
        return true;
    } catch (error) {
        if (error instanceof ApiError && error.status === 401) return false;
        throw error;
    }
}

export function emailError(email: string): string | undefined {
    if (!email.trim()) return "Informe seu e-mail.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
        return "Confira o e-mail. O formato é nome@exemplo.com.";
    }
}

export function nameError(name: string): string | undefined {
    if (name.trim().length < MIN_NAME) {
        return `Informe um nome com pelo menos ${MIN_NAME} letras.`;
    }
    if (name.trim().length > MAX_NAME) return `O nome pode ter no máximo ${MAX_NAME} caracteres.`;
}

/** Regras de uma senha nova; não valem para entrar. */
export function newPasswordError(password: string): string | undefined {
    if (password.length < MIN_PASSWORD) {
        return `A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.`;
    }
    if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) {
        return `A senha é longa demais. Use até ${MAX_PASSWORD_BYTES} caracteres; acentos e emojis contam como mais de um.`;
    }
}

/** O tamanho é conferido antes do envio: se a API recusa a senha, é por este motivo. */
export const LEAKED_PASSWORD =
    "Esta senha é muito comum ou já apareceu em vazamentos. Escolha outra.";
