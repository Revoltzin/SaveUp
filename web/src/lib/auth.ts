interface FieldError {
    path: string;
    message: string;
}

export class ApiError extends Error {
    constructor(
        readonly status: number,
        readonly fields: string[] = [],
    ) {
        super(`API respondeu ${status}`);
    }
}

export interface User {
    id: string;
    name: string;
    email: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`/api${path}`, init);
    const data = await response.json().catch(() => null);

    if (!response.ok) {
        const errors: FieldError[] = data?.errors ?? [];
        throw new ApiError(
            response.status,
            errors.map((error) => error.path),
        );
    }
    return data as T;
}

function post<T>(path: string, body: unknown = {}) {
    return request<T>(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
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

/** Mensagem para falhas que não pertencem a um campo específico. */
export function generalErrorMessage(error: unknown): string {
    if (error instanceof ApiError && error.status === 429) {
        return "Muitas tentativas seguidas. Aguarde 15 minutos e tente de novo.";
    }
    return "Não conseguimos falar com o servidor. Tente de novo em instantes.";
}

export function emailError(email: string): string | undefined {
    if (!email.trim()) return "Informe seu e-mail.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
        return "Confira o e-mail. O formato é nome@exemplo.com.";
    }
}
