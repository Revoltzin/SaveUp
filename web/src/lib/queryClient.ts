import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";

import { ApiError } from "./api";

/** `onSessionEnd` roda quando a API recusa a sessão (ela dura 1 hora). */
export function createQueryClient(onSessionEnd: () => void) {
    const onError = (error: unknown) => {
        if (error instanceof ApiError && error.status === 401) {
            client.clear();
            onSessionEnd();
        }
    };

    const client: QueryClient = new QueryClient({
        queryCache: new QueryCache({ onError }),
        mutationCache: new MutationCache({ onError }),
        defaultOptions: {
            queries: {
                // Repete só falhas de rede; a API tem limite de requisições.
                retry: (count, error) => !(error instanceof ApiError) && count < 2,
                refetchOnWindowFocus: false,
                // Trocar de página não busca tudo de novo; salvar algo sempre atualiza.
                staleTime: 60_000,
            },
        },
    });
    return client;
}
