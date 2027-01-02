import { generalErrorMessage } from "../lib/api";
import { secondaryButton } from "./buttonStyles";

/** Confirmação de uma ação. Fica presa à base da janela enquanto o fim da página não aparece. */
export function Notice({ message }: { message: string }) {
    return (
        <div role="status" className="sticky bottom-0 bg-green-deep text-green-line">
            {message && <p className="border-t border-paper/20 py-5">{message}</p>}
        </div>
    );
}

export function LoadError({ error }: { error: unknown }) {
    return (
        <div role="alert" className="py-10">
            <p className="text-alert">{generalErrorMessage(error)}</p>
            <button
                type="button"
                onClick={() => window.location.reload()}
                className={`${secondaryButton} mt-5`}
            >
                Tentar de novo
            </button>
        </div>
    );
}
