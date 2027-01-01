import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router";

import { generalErrorMessage } from "../lib/api";
import { getCurrentUser, logoutUser } from "../lib/auth";

const LINKS = [
    { to: "/inicio", label: "Metas", section: /^\/(inicio|metas)/ },
    { to: "/movimentacoes", label: "Movimentações", section: /^\/movimentacoes/ },
];

export function AppHeader() {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const queryClient = useQueryClient();
    const user = useQuery({ queryKey: ["me"], queryFn: getCurrentUser });

    const logout = useMutation({
        mutationFn: logoutUser,
        onSuccess: () => {
            navigate("/", { replace: true });
            queryClient.clear();
        },
    });

    return (
        <header className="py-6">
            <div className="flex items-center justify-between gap-6">
                <nav aria-label="Principal" className="-ml-3 flex">
                    {LINKS.map(({ to, label, section }) => {
                        const current = section.test(pathname);
                        return (
                            <Link
                                key={to}
                                to={to}
                                aria-current={current ? "page" : undefined}
                                className={`px-3 py-2 font-medium underline-offset-8 transition-colors hover:text-green-line ${
                                    current ? "underline" : "text-paper/75"
                                }`}
                            >
                                {label}
                            </Link>
                        );
                    })}
                </nav>
                <div className="flex min-w-0 items-center gap-3">
                    <p className="truncate text-paper/75 max-sm:hidden">{user.data?.name}</p>
                    <button
                        type="button"
                        onClick={() => logout.mutate()}
                        disabled={logout.isPending}
                        className="-mr-3 px-3 py-2 font-medium transition-colors hover:text-green-line"
                    >
                        Sair
                    </button>
                </div>
            </div>
            {logout.error && (
                <p role="alert" className="mt-3 text-alert">
                    {generalErrorMessage(logout.error)}
                </p>
            )}
        </header>
    );
}
