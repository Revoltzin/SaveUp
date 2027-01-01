import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";

import { AuthLayout } from "../components/AuthLayout";
import { primaryButton } from "../components/buttonStyles";
import { SocialLogin } from "../components/SocialLogin";
import { TextField } from "../components/TextField";
import { ApiError, generalErrorMessage } from "../lib/api";
import { emailError, registerUser } from "../lib/auth";

// Mesmos limites de src/schemas/auth.schema.ts, na API.
const MIN_PASSWORD = 8;
const MIN_NAME = 2;

const title = "font-display text-4xl leading-tight text-balance";

export function SignUp() {
    const navigate = useNavigate();
    // A etapa fica na URL para o botão "voltar" do navegador funcionar.
    const [params] = useSearchParams();
    const step = params.get("etapa");

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [name, setName] = useState("");
    const [error, setError] = useState<{ field: string; message: string }>();
    const [submitting, setSubmitting] = useState(false);

    const errorFor = (field: string) => (error?.field === field ? error.message : undefined);

    function submitEmail(event: FormEvent) {
        event.preventDefault();
        const message = emailError(email);
        if (message) return setError({ field: "email", message });
        setError(undefined);
        navigate("?etapa=senha");
    }

    function submitPassword(event: FormEvent) {
        event.preventDefault();
        if (password.length < MIN_PASSWORD) {
            const message = `A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.`;
            return setError({ field: "password", message });
        }
        setError(undefined);
        navigate("?etapa=nome");
    }

    async function submitName(event: FormEvent) {
        event.preventDefault();
        if (submitting) return;
        if (name.trim().length < MIN_NAME) {
            const message = `Informe um nome com pelo menos ${MIN_NAME} letras.`;
            return setError({ field: "name", message });
        }
        setError(undefined);
        setSubmitting(true);
        try {
            await registerUser({ name: name.trim(), email: email.trim(), password });
            navigate("/entrar", { replace: true, state: { createdEmail: email.trim() } });
        } catch (cause) {
            if (cause instanceof ApiError && cause.status === 409) {
                setError({
                    field: "email",
                    message: "Este e-mail já tem uma conta. Entre ou use outro.",
                });
                navigate("/cadastro");
            } else if (cause instanceof ApiError && cause.fields.includes("email")) {
                setError({
                    field: "email",
                    message: "Este e-mail não foi aceito. Confira e tente de novo.",
                });
                navigate("/cadastro");
            } else {
                setError({ field: "form", message: generalErrorMessage(cause) });
            }
        } finally {
            setSubmitting(false);
        }
    }

    // Ao recarregar a página os dados somem da memória, então a pessoa recomeça pelo e-mail.
    const missingData = (step === "senha" && !email) || (step === "nome" && !password);
    if (missingData) return <Navigate to="/cadastro" replace />;

    if (step === "senha") {
        return (
            <AuthLayout>
                <StepHeader current={1} />
                <form key="senha" onSubmit={submitPassword} noValidate>
                    <h1 className={title}>Crie uma senha</h1>
                    {/* Ajuda gerenciadores de senha a associar a senha ao e-mail. */}
                    <input
                        type="text"
                        name="username"
                        autoComplete="username"
                        value={email}
                        readOnly
                        tabIndex={-1}
                        aria-hidden="true"
                        className="sr-only"
                    />
                    <div className="mt-7">
                        <TextField
                            label="Senha"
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
                            error={errorFor("password")}
                        />
                    </div>
                    <button type="submit" className={`${primaryButton} mt-7 w-full`}>
                        Avançar
                    </button>
                </form>
            </AuthLayout>
        );
    }

    if (step === "nome") {
        return (
            <AuthLayout>
                <StepHeader current={2} />
                <form key="nome" onSubmit={submitName} noValidate>
                    <h1 className={title}>Como podemos chamar você?</h1>
                    <div className="mt-7">
                        <TextField
                            label="Nome"
                            name="name"
                            autoComplete="name"
                            autoFocus
                            value={name}
                            onChange={(event) => {
                                setName(event.target.value);
                                setError(undefined);
                            }}
                            hint="É assim que você vai aparecer no SaveUp."
                            error={errorFor("name")}
                        />
                    </div>
                    {errorFor("form") && (
                        <p role="alert" className="mt-5 text-sm leading-relaxed text-alert">
                            {errorFor("form")}
                        </p>
                    )}
                    <button
                        type="submit"
                        disabled={submitting}
                        className={`${primaryButton} mt-7 w-full`}
                    >
                        {submitting ? "Criando conta…" : "Criar conta"}
                    </button>
                </form>
            </AuthLayout>
        );
    }

    return (
        <AuthLayout>
            <form key="email" onSubmit={submitEmail} noValidate>
                <h1 className={title}>Crie sua conta</h1>
                <div className="mt-7">
                    <TextField
                        label="E-mail"
                        type="email"
                        name="email"
                        autoComplete="email"
                        placeholder="nome@exemplo.com"
                        value={email}
                        onChange={(event) => {
                            setEmail(event.target.value);
                            setError(undefined);
                        }}
                        error={errorFor("email")}
                    />
                </div>
                <button type="submit" className={`${primaryButton} mt-5 w-full`}>
                    Avançar
                </button>
            </form>
            <SocialLogin />
            <p className="mt-8 text-center text-paper/75">
                Já tem uma conta?{" "}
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

function StepHeader({ current }: { current: 1 | 2 }) {
    const navigate = useNavigate();

    return (
        <div className="mb-7">
            <div className="grid grid-cols-2 gap-1.5" aria-hidden="true">
                <span className="h-0.5 bg-paper" />
                <span className={`h-0.5 ${current === 2 ? "bg-paper" : "bg-paper/25"}`} />
            </div>
            <div className="mt-3 flex items-center justify-between text-sm text-paper/75">
                <button
                    type="button"
                    onClick={() => navigate(-1)}
                    className="-ml-2 px-2 py-2 font-medium text-paper transition-colors hover:text-green-line"
                >
                    Voltar
                </button>
                <p>Etapa {current} de 2</p>
            </div>
        </div>
    );
}
