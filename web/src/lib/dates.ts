// Lançamentos são dias sem horário (AAAA-MM-DD). Formatar em UTC evita trocar de dia pelo fuso.
const monthName = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
});
const weekday = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
});

function capitalize(text: string) {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Hoje, no fuso de quem está usando. */
export function today() {
    return new Intl.DateTimeFormat("en-CA").format(new Date());
}

/** Fuso de quem está usando, já pronto para a URL. */
export function timeZoneParam() {
    return `timeZone=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)}`;
}

/** `month` no formato AAAA-MM. */
export function shiftMonth(month: string, offset: number) {
    const [year = 0, index = 1] = month.split("-").map(Number);
    return new Date(Date.UTC(year, index - 1 + offset, 1)).toISOString().slice(0, 7);
}

export function formatMonth(month: string) {
    return capitalize(monthName.format(new Date(`${month}-01`)));
}

const monthOnly = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" });

/** Só o nome, em minúsculas: "janeiro". */
export function formatMonthName(month: string) {
    return monthOnly.format(new Date(`${month}-01`));
}

export function formatDay(day: string) {
    return capitalize(weekday.format(new Date(day)));
}
