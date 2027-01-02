import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { generalErrorMessage } from "../lib/api";
import { getCurrentUser, setWeeklySummary } from "../lib/auth";
import { secondaryButton } from "./buttonStyles";

/** Liga e desliga o resumo semanal por e-mail. */
export function WeeklySummary() {
    const queryClient = useQueryClient();
    const user = useQuery({ queryKey: ["me"], queryFn: getCurrentUser });
    const change = useMutation({
        mutationFn: setWeeklySummary,
        onSuccess: (updated) => queryClient.setQueryData(["me"], updated),
    });
    if (!user.data) return null;

    const { weeklySummary: enabled, email } = user.data;
    return (
        <section
            aria-labelledby="resumo"
            className="mt-14 grid gap-x-12 gap-y-5 border-t border-paper/20 pt-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
        >
            <div>
                <h2 id="resumo" className="font-display text-3xl">
                    Lembretes por e-mail
                </h2>
                <p role="status" className="mt-2 leading-relaxed wrap-break-word text-paper/80">
                    {enabled
                        ? `Ativados. O resumo chega às segundas-feiras em ${email}, só quando houver algo a lembrar.`
                        : "Receba um resumo às segundas-feiras, só quando houver algo a lembrar. Ele não mostra valores em dinheiro."}
                </p>
                {change.error && (
                    <p role="alert" className="mt-3 text-alert">
                        {generalErrorMessage(change.error)}
                    </p>
                )}
            </div>
            <button
                type="button"
                onClick={() => change.mutate(!enabled)}
                disabled={change.isPending}
                aria-label={`${enabled ? "Desativar" : "Ativar"} lembretes por e-mail`}
                className={secondaryButton}
            >
                {enabled ? "Desativar" : "Ativar"}
            </button>
        </section>
    );
}
