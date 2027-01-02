import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";

import { ApiError } from "../lib/api";
import { deleteAccount, type User } from "../lib/auth";
import { clearDismissed } from "../lib/reminders";
import { clearTheme } from "../lib/theme";
import { Dialog } from "./Dialog";
import { DialogFooter } from "./dialogParts";
import { TextField } from "./TextField";

export function DeleteAccountDialog({ user, onClose }: { user: User; onClose: () => void }) {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [value, setValue] = useState("");
    const [error, setError] = useState<string>();

    const byPassword = user.hasPassword;
    const mismatch = byPassword
        ? "Senha incorreta. Nada foi excluído."
        : "O e-mail não é o desta conta. Nada foi excluído.";

    const mutation = useMutation({
        mutationFn: () => deleteAccount(byPassword ? { password: value } : { email: value.trim() }),
        onSuccess: () => {
            clearDismissed();
            clearTheme();
            navigate("/", { replace: true, state: { accountDeleted: true } });
            queryClient.clear();
        },
    });
    const isMismatch = mutation.error instanceof ApiError && mutation.error.status === 403;

    function submit(event: FormEvent) {
        event.preventDefault();
        if (mutation.isPending) return;
        if (!value.trim()) {
            return setError(byPassword ? "Informe sua senha." : "Informe seu e-mail.");
        }
        mutation.mutate();
    }

    return (
        <Dialog
            title="Excluir sua conta?"
            description="Suas metas, aportes, movimentações, categorias e orçamentos serão apagados para sempre. Não dá para desfazer."
            onClose={onClose}
        >
            <form onSubmit={submit} noValidate className="mt-6 flex flex-col gap-5">
                <TextField
                    label={byPassword ? "Digite sua senha" : "Digite o e-mail da conta"}
                    type={byPassword ? "password" : "email"}
                    name={byPassword ? "password" : "email"}
                    autoComplete={byPassword ? "current-password" : "off"}
                    value={value}
                    onChange={(event) => {
                        setValue(event.target.value);
                        setError(undefined);
                        mutation.reset();
                    }}
                    hint={byPassword ? undefined : user.email}
                    error={error ?? (isMismatch ? mismatch : undefined)}
                />
                <DialogFooter
                    danger
                    error={isMismatch ? null : mutation.error}
                    pending={mutation.isPending}
                    label="Excluir conta"
                    pendingLabel="Excluindo…"
                    onClose={onClose}
                />
            </form>
        </Dialog>
    );
}
