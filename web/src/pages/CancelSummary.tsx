import { useState } from "react";
import { Link, useLocation } from "react-router";

import { AuthLayout } from "../components/AuthLayout";
import { primaryButton } from "../components/buttonStyles";
import { ApiError, generalErrorMessage } from "../lib/api";
import { cancelWeeklySummary } from "../lib/auth";

/** Destino do link de cancelamento. Pede um clique: programas de e-mail abrem links sozinhos. */
export function CancelSummary() {
    const token = useLocation().hash.slice(1);
    const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
    const [error, setError] = useState("");

    async function cancel() {
        setError("");
        setStatus("sending");
        try {
            await cancelWeeklySummary(token);
            setStatus("done");
        } catch (cause) {
            setStatus("idle");
            setError(
                cause instanceof ApiError && cause.status === 400
                    ? "Este link está incompleto. Abra-o de novo pelo e-mail ou desative o resumo na página inicial do SaveUp."
                    : generalErrorMessage(cause),
            );
        }
    }

    return (
        <AuthLayout>
            <div role="status">
                <h1 className="font-display text-4xl leading-tight text-balance">
                    {status === "done" ? "Resumo cancelado" : "Cancelar o resumo semanal?"}
                </h1>
                <p className="mt-3 leading-relaxed text-paper/80">
                    {status === "done"
                        ? "Você não vai mais receber lembretes por e-mail. Eles continuam no SaveUp."
                        : "Você deixa de receber os lembretes por e-mail. Eles continuam no SaveUp."}
                </p>
            </div>
            {error && (
                <p role="alert" className="mt-5 text-sm leading-relaxed text-alert">
                    {error}
                </p>
            )}
            {status === "done" ? (
                <Link to="/inicio" className={`${primaryButton} mt-7 w-full`}>
                    Ir para o SaveUp
                </Link>
            ) : (
                <button
                    type="button"
                    onClick={cancel}
                    disabled={status === "sending"}
                    className={`${primaryButton} mt-7 w-full`}
                >
                    {status === "sending" ? "Cancelando…" : "Cancelar resumo"}
                </button>
            )}
        </AuthLayout>
    );
}
