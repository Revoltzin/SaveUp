import type { UseMutationResult } from "@tanstack/react-query";
import type { FormEvent } from "react";

import { generalErrorMessage } from "../lib/api";
import { dangerButton, primaryButton, secondaryButton } from "./buttonStyles";
import { Dialog } from "./Dialog";

export interface DialogActions {
    onClose: () => void;
    /** Recebe a confirmação que a página mostra. */
    onDone: (message: string) => void;
}

interface ConfirmDeleteDialogProps {
    title: string;
    description: string;
    label: string;
    pendingLabel: string;
    mutation: UseMutationResult<unknown, Error, void>;
    onClose: () => void;
}

export function ConfirmDeleteDialog({
    title,
    description,
    label,
    pendingLabel,
    mutation,
    onClose,
}: ConfirmDeleteDialogProps) {
    function submit(event: FormEvent) {
        event.preventDefault();
        if (!mutation.isPending) mutation.mutate();
    }

    return (
        <Dialog title={title} description={description} onClose={onClose}>
            <form onSubmit={submit} className="mt-6 flex flex-col gap-5">
                <DialogFooter
                    danger
                    error={mutation.error}
                    pending={mutation.isPending}
                    label={label}
                    pendingLabel={pendingLabel}
                    onClose={onClose}
                />
            </form>
        </Dialog>
    );
}

interface DialogFooterProps {
    danger?: boolean;
    error: unknown;
    pending: boolean;
    label: string;
    pendingLabel: string;
    onClose: () => void;
}

export function DialogFooter({
    danger,
    error,
    pending,
    label,
    pendingLabel,
    onClose,
}: DialogFooterProps) {
    return (
        <>
            {error != null && (
                <p role="alert" className="text-sm leading-relaxed text-alert">
                    {generalErrorMessage(error)}
                </p>
            )}
            <div className="mt-2 flex flex-col gap-3 sm:flex-row-reverse">
                <button
                    type="submit"
                    disabled={pending}
                    className={`${danger ? dangerButton : primaryButton} flex-1`}
                >
                    {pending ? pendingLabel : label}
                </button>
                <button
                    type="button"
                    data-initial-focus={danger}
                    onClick={onClose}
                    className={secondaryButton}
                >
                    Cancelar
                </button>
            </div>
        </>
    );
}
