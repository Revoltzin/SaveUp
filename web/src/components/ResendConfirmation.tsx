import { useState } from "react";

import { generalErrorMessage } from "../lib/api";
import { resendConfirmation } from "../lib/auth";
import { secondaryButton } from "./buttonStyles";

/** Pede outro link de confirmação. A API exige a senha do cadastro, que ainda está na memória. */
export function ResendConfirmation({ email, password }: { email: string; password: string }) {
    const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
    const [error, setError] = useState("");

    async function resend() {
        setError("");
        setStatus("sending");
        try {
            await resendConfirmation({ email: email.trim(), password });
            setStatus("sent");
        } catch (cause) {
            setError(generalErrorMessage(cause));
            setStatus("idle");
        }
    }

    return (
        <div>
            <button
                type="button"
                onClick={resend}
                disabled={status === "sending"}
                className={`${secondaryButton} w-full`}
            >
                {status === "sending" ? "Enviando…" : "Enviar outro link"}
            </button>
            <p role="status" className="mt-3 text-sm leading-relaxed text-paper/75 empty:hidden">
                {status === "sent" &&
                    "Pedido recebido. Se um novo link chegar, use só ele: o anterior deixa de valer."}
            </p>
            {error && (
                <p role="alert" className="mt-3 text-sm leading-relaxed text-alert">
                    {error}
                </p>
            )}
        </div>
    );
}
