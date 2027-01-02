import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import { AuthLayout } from "../components/AuthLayout";
import { primaryButton } from "../components/buttonStyles";
import { hasSession } from "../lib/auth";

export function NotFound() {
    const session = useQuery({ queryKey: ["session"], queryFn: hasSession, gcTime: 0 });

    return (
        <AuthLayout>
            <div className="text-center">
                <h1 className="font-display text-4xl leading-tight">Página não encontrada</h1>
                <p className="mt-3 text-lg text-paper/80">
                    O endereço pode ter mudado ou estar incompleto.
                </p>
                {!session.isPending && (
                    <Link
                        to={session.data ? "/inicio" : "/"}
                        className={`${primaryButton} mt-8 w-full`}
                    >
                        {session.data ? "Ir para suas metas" : "Ir para o início"}
                    </Link>
                )}
            </div>
        </AuthLayout>
    );
}
