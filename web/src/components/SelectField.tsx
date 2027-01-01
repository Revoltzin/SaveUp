import { useId, type SelectHTMLAttributes } from "react";

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
    label: string;
    error?: string | undefined;
}

export function SelectField({ label, error, children, ...select }: SelectFieldProps) {
    const id = useId();

    return (
        <div>
            <label htmlFor={id} className="block font-medium">
                {label}
            </label>
            <div className="relative mt-2">
                <select
                    {...select}
                    id={id}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `${id}-message` : undefined}
                    className={`h-13 w-full appearance-none border bg-green-deep px-4 pr-12 text-base text-paper transition-colors duration-200 hover:border-paper focus:border-paper focus:outline-1 focus:outline-offset-0 focus:outline-paper ${
                        error ? "border-alert" : "border-paper/45"
                    }`}
                >
                    {children}
                </select>
                <svg
                    viewBox="0 0 12 8"
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 right-4 w-3 -translate-y-1/2"
                >
                    <path d="m1 1.5 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                </svg>
            </div>
            {error && (
                <p id={`${id}-message`} role="alert" className="mt-2 text-sm text-alert">
                    {error}
                </p>
            )}
        </div>
    );
}
