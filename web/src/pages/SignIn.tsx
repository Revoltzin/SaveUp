import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";

import { AuthLayout } from "../components/AuthLayout";
import { primaryButton } from "../components/buttonStyles";
import { SocialLogin } from "../components/SocialLogin";
import { TextField } from "../components/TextField";
import { ApiError, generalErrorMessage } from "../lib/api";
import { emailError, loginUser } from "../lib/auth";

/** Motivos enviados pela API quando o login com Google não termina. */
const GOOGLE_ERRORS: Record<string, string> = {
    indisponivel: "O login com Google ainda não está disponível. Entre com e-mail e senha.",
    cancelado: "Você cancelou o login com Google.",
    conta_existente: "Este e-mail já tem uma conta com senha. Entre com ela aqui.",
    falha: "Não conseguimos entrar com o Google. Tente de novo.",
};

export function SignIn() {
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const createdEmail: string | undefined = useLocation().state?.createdEmail;

    const [email, setEmail] = useState(createdEmail ?? "");
    const [password, setPassword] = useState("");
    const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>(
        () => {
            const message = GOOGLE_ERRORS[params.get("erro") ?? ""];
            return message ? { form: message } : {};
        },
    );
    const [submitting, setSubmitting] = useState(false);

    async function submit(event: FormEvent) {
        event.preventDefault();
        if (submitting) return;

        const invalidEmail = emailError(email);
        if (invalidEmail || !password) {
            return setErrors({
                ...(invalidEmail && { email: invalidEmail }),
                ...(!password && { password: "Informe sua senha." }),
            });
        }

        setErrors({});
        setSubmitting(true);
        try {
            await loginUser({ email: email.trim(), password });
            navigate("/inicio", { replace: true });
        } catch (cause) {
            const wrongCredentials =
                cause instanceof ApiError && (cause.status === 401 || cause.status === 400);
            setErrors({
                form: wrongCredentials ? "E-mail ou senha incorretos." : generalErrorMessage(cause),
            });
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <AuthLayout>
            <h1 className="font-display text-4xl leading-tight">
                {createdEmail ? "Conta criada" : "Boas-vindas de volta"}
            </h1>
            {createdEmail && (
                <p role="status" className="mt-2 text-paper/80">
                    Agora é só entrar com a senha que você escolheu.
                </p>
            )}
            <form onSubmit={submit} noValidate className="mt-7 flex flex-col gap-5">
                <TextField
                    label="E-mail"
                    type="email"
                    name="email"
                    autoComplete="username"
                    placeholder="nome@exemplo.com"
                    value={email}
                    onChange={(event) => {
                        setEmail(event.target.value);
                        setErrors({});
                    }}
                    error={errors.email}
                />
                <TextField
                    label="Senha"
                    type="password"
                    name="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => {
                        setPassword(event.target.value);
                        setErrors({});
                    }}
                    error={errors.password}
                />
                {errors.form && (
                    <p role="alert" className="text-sm leading-relaxed text-alert">
                        {errors.form}
                    </p>
                )}
                <button type="submit" disabled={submitting} className={`${primaryButton} w-full`}>
                    {submitting ? "Entrando…" : "Entrar"}
                </button>
            </form>
            {!createdEmail && (
                <>
                    <SocialLogin />
                    <p className="mt-8 text-center text-paper/75">
                        Ainda não tem uma conta?{" "}
                        <Link
                            to="/cadastro"
                            className="font-medium text-paper underline decoration-paper/45 underline-offset-4 transition-colors hover:decoration-paper"
                        >
                            Criar conta
                        </Link>
                    </p>
                </>
            )}
        </AuthLayout>
    );
}
