import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";

import { AppHeader } from "../components/AppHeader";
import { dangerButton, secondaryButton } from "../components/buttonStyles";
import { DeleteAccountDialog } from "../components/DeleteAccountDialog";
import { LoadError } from "../components/feedback";
import { TextField } from "../components/TextField";
import { WeeklySummary } from "../components/WeeklySummary";
import { generalErrorMessage } from "../lib/api";
import { getCurrentUser, logoutUser, nameError, updateName, type User } from "../lib/auth";
import { readTheme, saveTheme, THEMES } from "../lib/theme";

export function Profile() {
    const user = useQuery({ queryKey: ["me"], queryFn: getCurrentUser });

    return (
        <div className="min-h-svh bg-green-deep text-paper">
            <div className="mx-auto max-w-6xl px-6 pb-20 sm:px-10">
                <AppHeader />
                <main className="max-w-3xl pt-4">
                    <h1 className="font-display text-4xl leading-tight sm:text-5xl">Seu perfil</h1>
                    {user.error && <LoadError error={user.error} />}
                    {user.data && (
                        <>
                            <NameForm user={user.data} />
                            <ThemePicker />
                            <WeeklySummary />
                            <Section id="senha" title="Senha">
                                <p className="mt-2 leading-relaxed text-paper/80">
                                    Enviamos um link para o seu e-mail. Ao criar outra senha, você
                                    sai dos outros aparelhos.
                                </p>
                                <Link
                                    to="/esqueci-senha"
                                    state={{ email: user.data.email }}
                                    className={`${secondaryButton} mt-5 max-sm:w-full`}
                                >
                                    Criar nova senha
                                </Link>
                            </Section>
                            <Logout />
                            <DeleteAccount user={user.data} />
                        </>
                    )}
                </main>
            </div>
        </div>
    );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
    return (
        <section aria-labelledby={id} className="mt-14 border-t border-paper/20 pt-8">
            <h2 id={id} className="font-display text-3xl">
                {title}
            </h2>
            {children}
        </section>
    );
}

function NameForm({ user }: { user: User }) {
    const queryClient = useQueryClient();
    const [name, setName] = useState(user.name);
    const [error, setError] = useState<string>();
    const change = useMutation({
        mutationFn: updateName,
        onSuccess: (updated) => {
            queryClient.setQueryData(["me"], updated);
            setName(updated.name);
        },
    });

    function submit(event: FormEvent) {
        event.preventDefault();
        if (change.isPending) return;
        const message = nameError(name);
        setError(message);
        if (!message) change.mutate(name.trim());
    }

    return (
        <Section id="dados" title="Seus dados">
            <form onSubmit={submit} noValidate className="mt-5">
                <TextField
                    label="Nome"
                    name="name"
                    autoComplete="name"
                    value={name}
                    onChange={(event) => {
                        setName(event.target.value);
                        setError(undefined);
                        change.reset();
                    }}
                    error={error ?? (change.error ? generalErrorMessage(change.error) : undefined)}
                />
                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
                    <button
                        type="submit"
                        disabled={change.isPending}
                        className={`${secondaryButton} max-sm:w-full`}
                    >
                        {change.isPending ? "Salvando…" : "Salvar nome"}
                    </button>
                    <p role="status" className="text-green-line">
                        {change.isSuccess && "Nome salvo."}
                    </p>
                </div>
            </form>
            <p className="mt-7 font-medium">E-mail</p>
            <p className="mt-1 wrap-break-word text-paper/80">{user.email}</p>
        </Section>
    );
}

function ThemePicker() {
    const [selected, setSelected] = useState(readTheme);

    return (
        <Section id="aparencia" title="Aparência">
            <p id="aparencia-ajuda" className="mt-2 leading-relaxed text-paper/80">
                A cor escolhida vale neste navegador.
            </p>
            <div
                role="radiogroup"
                aria-labelledby="aparencia"
                aria-describedby="aparencia-ajuda"
                className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4"
            >
                {THEMES.map(({ id, label, swatch, accent }) => (
                    <label
                        key={id}
                        className="cursor-pointer border border-paper/45 p-3 transition-colors hover:border-paper has-checked:border-paper has-checked:outline-1 has-checked:outline-paper has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-paper"
                    >
                        <input
                            type="radio"
                            name="theme"
                            value={id}
                            checked={selected === id}
                            onChange={() => {
                                saveTheme(id);
                                setSelected(id);
                            }}
                            className="sr-only"
                        />
                        <span
                            aria-hidden="true"
                            className="grid h-16 place-items-center border border-paper/25"
                            style={{ background: swatch, color: accent }}
                        >
                            <span className="font-display text-3xl leading-none">S</span>
                        </span>
                        <span className="mt-3 block font-medium">{label}</span>
                        <span aria-hidden="true" className="block h-5 text-sm text-paper/75">
                            {selected === id && "Em uso"}
                        </span>
                    </label>
                ))}
            </div>
        </Section>
    );
}

function Logout() {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const logout = useMutation({
        mutationFn: logoutUser,
        onSuccess: () => {
            navigate("/", { replace: true });
            queryClient.clear();
        },
    });

    return (
        <div className="mt-14 border-t border-paper/20 pt-8">
            <button
                type="button"
                onClick={() => logout.mutate()}
                disabled={logout.isPending}
                className={`${secondaryButton} max-sm:w-full`}
            >
                Sair da conta
            </button>
            {logout.error && (
                <p role="alert" className="mt-3 text-alert">
                    {generalErrorMessage(logout.error)}
                </p>
            )}
        </div>
    );
}

function DeleteAccount({ user }: { user: User }) {
    const [open, setOpen] = useState(false);

    return (
        <Section id="excluir" title="Excluir conta">
            <p className="mt-2 leading-relaxed text-paper/80">
                Apaga sua conta e tudo o que você registrou no SaveUp. Não dá para desfazer.
            </p>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className={`${dangerButton} mt-5 max-sm:w-full`}
            >
                Excluir minha conta
            </button>
            {open && <DeleteAccountDialog user={user} onClose={() => setOpen(false)} />}
        </Section>
    );
}
