import { useState } from "react";

import { formatTyped, readTyped } from "../lib/money";
import { TextField } from "./TextField";

interface MoneyFieldProps {
    label: string;
    cents: number;
    /** Recebe 0 enquanto o texto do campo não for um valor válido. */
    onChange: (cents: number) => void;
    error?: string | undefined;
    autoFocus?: boolean;
    "data-initial-focus"?: boolean;
}

export function MoneyField({ cents, onChange, error, ...field }: MoneyFieldProps) {
    // Um texto inválido fica no campo como foi digitado, em vez de virar outro valor.
    const [invalidText, setInvalidText] = useState<string>();
    const value = invalidText ?? formatTyped(cents);

    return (
        <TextField
            {...field}
            prefix="R$"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0,00"
            value={value}
            onChange={(event) => {
                const text = event.target.value;
                const { inputType = "" } = event.nativeEvent as InputEvent;
                const isKeystroke =
                    invalidText === undefined &&
                    /^(insert(Composition)?Text|delete)/.test(inputType);
                const typed = readTyped(text, isKeystroke ? value : undefined);

                setInvalidText(typed === undefined ? text : undefined);
                onChange(typed ?? 0);
            }}
            error={
                invalidText === undefined
                    ? error
                    : "Use só números, até R$ 99.999.999,99. Os dois últimos são os centavos."
            }
        />
    );
}
