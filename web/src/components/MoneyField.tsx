import { formatTyped, parseTyped } from "../lib/money";
import { TextField } from "./TextField";

interface MoneyFieldProps {
    label: string;
    cents: number;
    onChange: (cents: number) => void;
    error?: string | undefined;
    autoFocus?: boolean;
    "data-initial-focus"?: boolean;
}

export function MoneyField({ cents, onChange, ...field }: MoneyFieldProps) {
    return (
        <TextField
            {...field}
            prefix="R$"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0,00"
            value={formatTyped(cents)}
            onChange={(event) => onChange(parseTyped(event.target.value))}
        />
    );
}
