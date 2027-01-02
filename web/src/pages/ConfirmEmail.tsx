import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import { AuthLayout } from "../components/AuthLayout";
import { primaryButton } from "../components/buttonStyles";
import { TextField } from "../components/TextField";
import { ApiError, generalErrorMessage } from "../lib/api";
import { confirmEmail } from "../lib/auth";

const title = "font-display text-4xl leading-tight text-balance";

/** Destino do link enviado por e-mail. O token vem depois do #, que não chega ao servidor. */
export function ConfirmEmail() {
    const navigate = useNavigate();
    const token = useLocation().hash.slice(1);

    const [password, setPassword] = useState("");
    const [error, setError] = useState<{ field: "password" | "form"; message: string }>();
    const [invalidLink, setInvalidLink] = useState(!token);
    const [submitting, setSubmitting] = useState(false);

    async function submit(event: FormEvent) {
        event.preventDefault();
        if (submitting) return;
        if (!password) return setError({ field: "password", message: "Informe sua senha." });

        setError(undefined);
        setSubmitting(true);
        try {
            await confirmEmail({ token, password });
            navigate("/inicio", { replace: true });
        } catch (cause) {
            if (cause instanceof ApiError && cause.status === 400) {
                setInvalidLink(true);
            } else if (cause instanceof ApiError && cause.status === 401) {
                setError({
                    field: "password",
                    message: "Esta não é a senha escolhida no cadastro. Confira e tente de novo.",
                });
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
                        Ele pode ter expirado, já ter sido usado ou estar incompleto. Entre com seu
                        e-mail e senha: se ainda faltar confirmar, você poderá pedir outro link.
                    </p>
                </div>
                <Link to="/entrar" className={`${primaryButton} mt-7 w-full`}>
                    Entrar
                </Link>
            </AuthLayout>
        );
    }

    return (
        <AuthLayout>
            <form onSubmit={submit} noValidate>
                <h1 className={title}>Confirme seu e-mail</h1>
                <p className="mt-3 leading-relaxed text-paper/80">
                    Digite a senha que você escolheu no cadastro para criar sua conta.
                </p>
                <div className="mt-7">
                    <TextField
                        label="Senha"
                        type="password"
                        name="password"
                        autoComplete="current-password"
                        autoFocus
                        value={password}
                        onChange={(event) => {
                            setPassword(event.target.value);
                            setError(undefined);
                        }}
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
                    {submitting ? "Confirmando…" : "Confirmar e entrar"}
                </button>
            </form>
            <p className="mt-8 text-sm leading-relaxed text-paper/75">
                Não foi você que se cadastrou? Feche esta página: nenhuma conta será criada.
            </p>
        </AuthLayout>
    );
}
