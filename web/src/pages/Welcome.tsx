import { Link, useLocation } from "react-router";

import { primaryButton, secondaryButton } from "../components/buttonStyles";
import { Rosette } from "../components/Rosette";

export function Welcome() {
    const accountDeleted: boolean = useLocation().state?.accountDeleted ?? false;

    return (
        <main className="relative flex min-h-svh flex-col overflow-hidden bg-green-deep text-paper">
            <Rosette className="pointer-events-none absolute -top-8 max-sm:[@media(max-height:740px)]:-top-24 left-1/2 w-[22rem] -translate-x-1/2 text-green-line sm:-top-28 sm:-right-36 sm:left-auto sm:w-[38rem] sm:translate-x-0 lg:top-1/2 lg:-right-32 lg:w-[min(52rem,56vw)] lg:-translate-y-1/2" />

            <div className="relative mx-auto flex w-full max-w-7xl flex-1 flex-col px-6 py-12 sm:px-10">
                <div className="mt-auto max-w-xl pt-76 max-sm:[@media(max-height:740px)]:pt-56 lg:my-auto lg:pt-0">
                    {accountDeleted && (
                        <p role="status" className="mb-6 text-lg text-green-line">
                            Sua conta e todos os seus dados foram excluídos.
                        </p>
                    )}
                    <h1 className="-ml-1 font-display text-[5.25rem] leading-none sm:text-9xl lg:-ml-2 lg:text-[9.5rem]">
                        SaveUp
                    </h1>
                    <p className="mt-5 font-display text-2xl leading-tight sm:text-4xl lg:mt-7">
                        Patrimônio se constrói aos poucos.
                    </p>
                    <p className="mt-4 max-w-md text-lg leading-relaxed text-paper/80">
                        Defina suas metas, registre cada aporte e acompanhe quanto você já guardou.
                    </p>

                    <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:gap-4">
                        <Link to="/cadastro" className={primaryButton}>
                            Criar conta
                        </Link>
                        <Link to="/entrar" className={secondaryButton}>
                            Entrar
                        </Link>
                    </div>
                </div>
            </div>
        </main>
    );
}
