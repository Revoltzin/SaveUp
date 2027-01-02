import { Link, useLocation } from "react-router";

const LINKS = [
    { to: "/inicio", label: "Metas", section: /^\/(inicio|metas)/ },
    { to: "/movimentacoes", label: "Movimentações", section: /^\/movimentacoes/ },
    { to: "/orcamentos", label: "Orçamentos", section: /^\/orcamentos/ },
    { to: "/perfil", label: "Perfil", section: /^\/perfil/ },
];

export function AppHeader() {
    const { pathname } = useLocation();

    return (
        <header className="py-6">
            <nav aria-label="Principal" className="-mx-1.5 flex max-sm:text-sm sm:-mx-3">
                {LINKS.map(({ to, label, section }) => {
                    const current = section.test(pathname);
                    return (
                        <Link
                            key={to}
                            to={to}
                            aria-current={current ? "page" : undefined}
                            className={`px-1.5 py-3 font-medium underline-offset-8 transition-colors last:ml-auto sm:px-3 sm:py-2 hover:text-green-line ${
                                current ? "underline" : "text-paper/75"
                            }`}
                        >
                            {label}
                        </Link>
                    );
                })}
            </nav>
        </header>
    );
}
