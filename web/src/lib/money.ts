const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const decimal = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2 });

// A API guarda Decimal(10, 2): até 99.999.999,99.
const MAX_DIGITS = 10;

export function toCents(value: string) {
    return Math.round(Number(value) * 100);
}

export function formatMoney(cents: number) {
    return currency.format(cents / 100);
}

const count = (text: string, character: string) => text.split(character).length - 1;

/**
 * Lê o texto do campo em centavos, do jeito dos apps de banco: 1, 12, 1234 → 12,34.
 * Devolve `undefined` quando ele não é um valor, como "-100,005".
 *
 * `previous` é o que o campo mostrava antes de uma tecla: os separadores que já estavam lá foram
 * postos pela formatação. Em um texto colado, eles precisam formar um valor completo.
 */
export function readTyped(text: string, previous?: string): number | undefined {
    const trimmed = text.trim();
    const isValid =
        previous === undefined
            ? /^(\d*|(\d+|\d{1,3}(\.\d{3})+),\d{2})$/.test(trimmed)
            : /^[\d.,]*$/.test(trimmed) &&
              count(trimmed, ",") <= count(previous, ",") &&
              count(trimmed, ".") <= count(previous, ".");
    if (!isValid) return undefined;

    const digits = trimmed.replace(/\D/g, "").replace(/^0+/, "");
    if (digits.length <= MAX_DIGITS) return Number(digits);
    // Uma tecla a mais não muda o valor; um texto colado grande demais é recusado.
    return previous === undefined ? undefined : readTyped(previous);
}

export function formatTyped(cents: number) {
    return cents ? decimal.format(cents / 100) : "";
}
