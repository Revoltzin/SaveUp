import type { ReactNode } from "react";
import { Link } from "react-router";

import { Rosette } from "./Rosette";

/** Moldura das telas de cadastro e entrada: selo no topo e uma coluna central. */
export function AuthLayout({ children }: { children: ReactNode }) {
    return (
        <main className="relative flex min-h-svh flex-col items-center overflow-hidden bg-green-deep px-6 text-paper">
            <Rosette className="pointer-events-none absolute -top-24 w-72 text-green-line roomy:-top-32 roomy:w-[26rem]" />
            <Link
                to="/"
                aria-label="SaveUp, voltar ao início"
                className="absolute top-3 size-[4.5rem] rounded-full roomy:top-6 roomy:size-26"
            />
            <div className="relative w-full max-w-sm pt-54 pb-12 roomy:pt-78">{children}</div>
        </main>
    );
}
