import { useEffect, useState } from "react";
import { useNavigate } from "react-router";

import { AuthLayout } from "../components/AuthLayout";
import { primaryButton, secondaryButton } from "../components/buttonStyles";
import { ApiError, generalErrorMessage, getCurrentUser, logoutUser, type User } from "../lib/auth";

/** Tela provisória depois do login, até o painel existir. */
export function Home() {
    const navigate = useNavigate();
    const [user, setUser] = useState<User>();
    const [error, setError] = useState<string>();

    useEffect(() => {
        let active = true;
        getCurrentUser()
            .then((current) => active && setUser(current))
            .catch((cause) => {
                if (!active) return;
                const noSession =
                    cause instanceof ApiError && (cause.status === 401 || cause.status === 404);
                if (noSession) navigate("/entrar", { replace: true });
                else setError(generalErrorMessage(cause));
            });
        return () => {
            active = false;
        };
    }, [navigate]);

    async function logout() {
        try {
            await logoutUser();
            navigate("/", { replace: true });
        } catch (cause) {
            setError(generalErrorMessage(cause));
        }
    }

    return (
        <AuthLayout>
            {user && (
                <>
                    <h1 className="font-display text-4xl leading-tight wrap-break-word">
                        Olá, {user.name}
                    </h1>
                    <p className="mt-3 text-lg text-paper/80">
                        Seu painel ainda está em construção.
                    </p>
                    <button
                        type="button"
                        onClick={logout}
                        className={`${secondaryButton} mt-8 w-full`}
                    >
                        Sair
                    </button>
                </>
            )}
            {error && (
                <p role="alert" className="mt-5 leading-relaxed text-alert">
                    {error}
                </p>
            )}
            {error && !user && (
                <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className={`${primaryButton} mt-6 w-full`}
                >
                    Tentar de novo
                </button>
            )}
        </AuthLayout>
    );
}
