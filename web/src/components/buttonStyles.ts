const base =
    "inline-flex min-h-13 items-center justify-center border px-8 text-base font-medium transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-60";

export const primaryButton = `${base} border-paper bg-paper text-ink enabled:hover:border-green-line enabled:hover:bg-green-line [a]:hover:border-green-line [a]:hover:bg-green-line`;

export const secondaryButton = `${base} border-paper/45 bg-green-deep text-paper enabled:hover:border-paper enabled:hover:bg-green-mid [a]:hover:border-paper [a]:hover:bg-green-mid`;

export const dangerButton = `${base} border-alert bg-alert text-ink enabled:hover:border-paper enabled:hover:bg-paper`;
