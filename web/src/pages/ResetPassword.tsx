import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import { AuthLayout } from "../components/AuthLayout";
import { primaryButton } from "../components/buttonStyles";
import { TextField } from "../components/TextField";
import { ApiError, generalErrorMessage } from "../lib/api";
import { LEAKED_PASSWORD, newPasswordError, resetPassword } from "../lib/auth";
import { MIN_PASSWORD } from "../lib/limits";

const title = "font-display text-4xl leading-tight text-balance";

/** Destino do link enviado por e-mail. O token vem depois do #, que não chega ao servidor. */
export function ResetPassword() {
    const navigate = useNavigate();
    const token = useLocation().hash.slice(1);

    const [password, setPassword] = useState("");
    const [error, setError] = useState<{ field: "password" | "form"; message: string }>();
    const [invalidLink, setInvalidLink] = useState(!token);
    const [submitting, setSubmitting] = useState(false);

    async function submit(event: FormEvent) {
        event.preventDefault();
        if (submitting) return;
        const message = newPasswordError(password);
        if (message) return setError({ field: "password", message });

        setError(undefined);
        setSubmitting(true);
        try {
            await resetPassword({ token, password });
            navigate("/inicio", { replace: true });
        } catch (cause) {
            if (cause instanceof ApiError && cause.fields.includes("password")) {
                setError({ field: "password", message: LEAKED_PASSWORD });
            } else if (cause instanceof ApiError && cause.status === 400) {
                setInvalidLink(true);
            } else {
                setError({ field: "form", message: generalErrorMessage(cause) });
            }
        } finally {
            setSubmitting(false);
        }
    }

    if (invalidLink) {
        return (
            <AuthLayout>
                <div role="alert">
                    <h1 className={title}>Este link não vale mais</h1>
                    <p className="mt-3 leading-relaxed text-paper/80">
                        Ele pode ter expirado, já ter sido usado ou estar incompleto. Peça outro
                        para criar sua nova senha.
                    </p>
                </div>
                <Link to="/esqueci-senha" className={`${primaryButton} mt-7 w-full`}>
                    Pedir outro link
                </Link>
            </AuthLayout>
        );
    }

    return (
        <AuthLayout>
            <form onSubmit={submit} noValidate>
                <h1 className={title}>Crie uma nova senha</h1>
                <p className="mt-3 leading-relaxed text-paper/80">
                    Ao salvar, você entra aqui e sai dos outros aparelhos.
                </p>
                <div className="mt-7">
                    <TextField
                        label="Nova senha"
                        type="password"
                        name="password"
                        autoComplete="new-password"
                        autoFocus
                        value={password}
                        onChange={(event) => {
                            setPassword(event.target.value);
                            setError(undefined);
                        }}
                        hint={`Use pelo menos ${MIN_PASSWORD} caracteres.`}
                        error={error?.field === "password" ? error.message : undefined}
                    />
                </div>
                {error?.field === "form" && (
                    <p role="alert" className="mt-5 text-sm leading-relaxed text-alert">
                        {error.message}
                    </p>
                )}
                <button
                    type="submit"
                    disabled={submitting}
                    className={`${primaryButton} mt-7 w-full`}
                >
                    {submitting ? "Salvando…" : "Salvar e entrar"}
                </button>
            </form>
        </AuthLayout>
    );
}
