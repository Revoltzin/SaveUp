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

/** Lê o que foi digitado como centavos, do jeito dos apps de banco: 1, 12, 1234 → 12,34. */
export function parseTyped(text: string) {
    return Number(text.replace(/\D/g, "").replace(/^0+/, "").slice(0, MAX_DIGITS));
}

export function formatTyped(cents: number) {
    return cents ? decimal.format(cents / 100) : "";
}
