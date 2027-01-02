import { ApiError, post, request } from "./api";

export interface User {
    id: string;
    name: string;
    email: string;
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

export function logoutUser() {
    return post<null>("/auth/logout");
}

export function getCurrentUser() {
    return request<User>("/me");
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
