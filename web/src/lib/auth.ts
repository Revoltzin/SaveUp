import { post, request } from "./api";

export interface User {
    id: string;
    name: string;
    email: string;
}

export function registerUser(input: { name: string; email: string; password: string }) {
    return post<User>("/auth/register", input);
}

export function loginUser(input: { email: string; password: string }) {
    // A sessão fica em um cookie httpOnly; o token da resposta serve a outros clientes.
    return post<unknown>("/auth/login", input);
}

export function logoutUser() {
    return post<null>("/auth/logout");
}

export function getCurrentUser() {
    return request<User>("/me");
}

export function emailError(email: string): string | undefined {
    if (!email.trim()) return "Informe seu e-mail.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
        return "Confira o e-mail. O formato é nome@exemplo.com.";
    }
}
