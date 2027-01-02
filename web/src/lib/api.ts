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

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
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

function send<T>(method: string, path: string, body: unknown) {
    return request<T>(path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
}

export function post<T>(path: string, body: unknown = {}) {
    return send<T>("POST", path, body);
}

export function patch<T>(path: string, body: unknown) {
    return send<T>("PATCH", path, body);
}

export function put<T>(path: string, body: unknown) {
    return send<T>("PUT", path, body);
}

/** Mensagem para falhas que não pertencem a um campo específico. */
export function generalErrorMessage(error: unknown): string {
    if (error instanceof ApiError && error.status === 429) {
        return "Muitas tentativas seguidas. Aguarde 15 minutos e tente de novo.";
    }
    if (error instanceof ApiError && error.status === 400) {
        return "Algum dado não foi aceito. Confira os campos e tente de novo.";
    }
    return "Não conseguimos falar com o servidor. Tente de novo em instantes.";
}
