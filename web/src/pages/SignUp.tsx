import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";

import { AuthLayout } from "../components/AuthLayout";
import { primaryButton } from "../components/buttonStyles";
import { ResendConfirmation } from "../components/ResendConfirmation";
import { SocialLogin } from "../components/SocialLogin";
import { TextField } from "../components/TextField";
import { ApiError, generalErrorMessage } from "../lib/api";
import { emailError, registerUser } from "../lib/auth";
import { MAX_EMAIL, MAX_NAME, MAX_PASSWORD_BYTES, MIN_NAME, MIN_PASSWORD } from "../lib/limits";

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
        if (email.trim().length > MAX_EMAIL) {
            const message = `O e-mail pode ter no máximo ${MAX_EMAIL} caracteres.`;
            return setError({ field: "email", message });
        }
        setError(undefined);
        navigate("?etapa=senha");
    }

    function submitPassword(event: FormEvent) {
        event.preventDefault();
        if (password.length < MIN_PASSWORD) {
            const message = `A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.`;
            return setError({ field: "password", message });
        }
        if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) {
            const message = `A senha é longa demais. Use até ${MAX_PASSWORD_BYTES} caracteres; acentos e emojis contam como mais de um.`;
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
        if (name.trim().length > MAX_NAME) {
            const message = `O nome pode ter no máximo ${MAX_NAME} caracteres.`;
            return setError({ field: "name", message });
        }
        setError(undefined);
        setSubmitting(true);
        try {
            await registerUser({ name: name.trim(), email: email.trim(), password });
            navigate("/cadastro?etapa=confira", { replace: true });
        } catch (cause) {
            if (cause instanceof ApiError && cause.fields.includes("email")) {
                setError({
                    field: "email",
                    message: "Este e-mail não foi aceito. Confira e tente de novo.",
                });
                navigate("/cadastro");
            } else if (cause instanceof ApiError && cause.fields.includes("password")) {
                // O tamanho já foi conferido aqui: a API recusou por ser comum ou vazada.
                setError({
                    field: "password",
                    message:
                        "Esta senha é muito comum ou já apareceu em vazamentos. Escolha outra.",
                });
                navigate("/cadastro?etapa=senha");
            } else {
                setError({ field: "form", message: generalErrorMessage(cause) });
            }
        } finally {
            setSubmitting(false);
        }
    }

    // Ao recarregar a página os dados somem da memória, então a pessoa recomeça pelo e-mail.
    const missingData =
        (step === "senha" && !email) || ((step === "nome" || step === "confira") && !password);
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

    if (step === "confira") {
        return (
            <AuthLayout>
                <div role="status">
                    <h1 className={title}>Confira seu e-mail</h1>
                    <p className="mt-3 leading-relaxed text-paper/80">
                        Se for possível usar{" "}
                        <span className="font-medium break-words text-paper">{email.trim()}</span>,
                        você receberá uma mensagem com os próximos passos.
                    </p>
                    <p className="mt-3 leading-relaxed text-paper/80">
                        O link vale por 1 hora. Se não encontrar a mensagem, procure no spam.
                    </p>
                </div>
                <div className="mt-7">
                    <ResendConfirmation email={email} password={password} />
                </div>
                <p className="mt-8 text-center text-paper/75">
                    Errou o e-mail?{" "}
                    <Link
                        to="/cadastro"
                        className="font-medium text-paper underline decoration-paper/45 underline-offset-4 transition-colors hover:decoration-paper"
                    >
                        Corrigir
                    </Link>
                </p>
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
