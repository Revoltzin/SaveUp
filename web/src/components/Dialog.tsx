import { useEffect, useId, useRef, type ReactNode } from "react";

interface DialogProps {
    title: string;
    description?: string;
    onClose: () => void;
    children: ReactNode;
}

/** Abre ao ser montado. O <dialog> nativo cuida do foco e da tecla Esc. */
export function Dialog({ title, description, onClose, children }: DialogProps) {
    const ref = useRef<HTMLDialogElement>(null);
    const titleId = useId();

    useEffect(() => {
        const dialog = ref.current;
        dialog?.showModal();
        // Sem essa marca, o navegador foca o primeiro campo ou botão.
        dialog?.querySelector<HTMLElement>("[data-initial-focus]")?.focus();
        return () => dialog?.close();
    }, []);

    return (
        <dialog
            ref={ref}
            aria-labelledby={titleId}
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
            className="m-auto w-[calc(100%-2rem)] max-w-md border border-paper/25 bg-green-deep p-6 text-paper backdrop:bg-ink/70 sm:p-8"
        >
            <h2 id={titleId} className="font-display text-3xl leading-tight wrap-break-word">
                {title}
            </h2>
            {description && <p className="mt-2 text-paper/75">{description}</p>}
            {children}
        </dialog>
    );
}
