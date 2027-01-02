import { useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router";

import { AuthLayout } from "../components/AuthLayout";
import { primaryButton, secondaryButton } from "../components/buttonStyles";
import { TextField } from "../components/TextField";
import { generalErrorMessage } from "../lib/api";
import { emailError, forgotPassword } from "../lib/auth";

const title = "font-display text-4xl leading-tight text-balance";

export function ForgotPassword() {
    // O que já foi digitado na tela de entrada.
    const typedEmail: string | undefined = useLocation().state?.email;
    const [email, setEmail] = useState(typedEmail ?? "");
    const [error, setError] = useState<{ field: "email" | "form"; message: string }>();
    const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");

    async function submit(event: FormEvent) {
        event.preventDefault();
        if (status === "sending") return;
        const message = emailError(email);
        if (message) return setError({ field: "email", message });

        setError(undefined);
        setStatus("sending");
        try {
            await forgotPassword(email.trim());
            setStatus("sent");
        } catch (cause) {
            setError({ field: "form", message: generalErrorMessage(cause) });
            setStatus("idle");
        }
    }

    if (status === "sent") {
        return (
            <AuthLayout>
                <div role="status">
                    <h1 className={title}>Confira seu e-mail</h1>
                    <p className="mt-3 leading-relaxed text-paper/80">
                        Se houver uma conta com{" "}
                        <span className="font-medium wrap-break-word text-paper">
                            {email.trim()}
                        </span>
                        , você receberá um link para criar uma nova senha.
                    </p>
                    <p className="mt-3 leading-relaxed text-paper/80">
                        O link vale por 1 hora. Se não encontrar a mensagem, procure no spam.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => setStatus("idle")}
                    className={`${secondaryButton} mt-7 w-full`}
                >
                    Usar outro e-mail ou reenviar
                </button>
            </AuthLayout>
        );
    }

    return (
        <AuthLayout>
            <form onSubmit={submit} noValidate>
                <h1 className={title}>Esqueceu sua senha?</h1>
                <p className="mt-3 leading-relaxed text-paper/80">
                    Informe o e-mail da sua conta para receber um link e criar outra.
                </p>
                <div className="mt-7">
                    <TextField
                        label="E-mail"
                        type="email"
                        name="email"
                        autoComplete="username"
                        placeholder="nome@exemplo.com"
                        value={email}
                        onChange={(event) => {
                            setEmail(event.target.value);
                            setError(undefined);
                        }}
                        error={error?.field === "email" ? error.message : undefined}
                    />
                </div>
                {error?.field === "form" && (
                    <p role="alert" className="mt-5 text-sm leading-relaxed text-alert">
                        {error.message}
                    </p>
                )}
                <button
                    type="submit"
                    disabled={status === "sending"}
                    className={`${primaryButton} mt-7 w-full`}
                >
                    {status === "sending" ? "Enviando…" : "Enviar link"}
                </button>
            </form>
            <p className="mt-8 text-center text-paper/75">
                Lembrou a senha?{" "}
                <Link
                    to="/entrar"
                    className="font-medium text-paper underline decoration-paper/45 underline-offset-4 transition-colors hover:decoration-paper"
                >
                    Entrar
                </Link>
            </p>
        </AuthLayout>
    );
}
