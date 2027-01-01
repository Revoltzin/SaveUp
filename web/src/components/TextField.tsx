import { useId, useState, type InputHTMLAttributes } from "react";

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
    label: string;
    hint?: string;
    error?: string | undefined;
}

export function TextField({ label, hint, error, type = "text", ...input }: TextFieldProps) {
    const id = useId();
    const [visible, setVisible] = useState(false);
    const isPassword = type === "password";
    const message = error ?? hint;

    return (
        <div>
            <label htmlFor={id} className="block font-medium">
                {label}
            </label>
            <div className="relative mt-2">
                <input
                    {...input}
                    id={id}
                    type={isPassword && visible ? "text" : type}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={message ? `${id}-message` : undefined}
                    className={`h-13 w-full border bg-green-deep px-4 text-base text-paper transition-colors duration-200 placeholder:text-paper/55 hover:border-paper focus:border-paper focus:outline-1 focus:outline-offset-0 focus:outline-paper ${
                        isPassword ? "pr-24" : ""
                    } ${error ? "border-alert" : "border-paper/45"}`}
                />
                {isPassword && (
                    <button
                        type="button"
                        onClick={() => setVisible(!visible)}
                        aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
                        className="absolute inset-y-0 right-0 px-4 text-sm font-medium text-green-line transition-colors hover:text-paper focus-visible:-outline-offset-4"
                    >
                        {visible ? "Ocultar" : "Mostrar"}
                    </button>
                )}
            </div>
            {message && (
                <p
                    id={`${id}-message`}
                    role={error ? "alert" : undefined}
                    className={`mt-2 text-sm leading-relaxed ${error ? "text-alert" : "text-paper/75"}`}
                >
                    {message}
                </p>
            )}
        </div>
    );
}
