// Datas de transação são gravadas como meia-noite UTC do dia informado, então
// os limites de período também são calculados em UTC.
export function startOfDay(isoDate: string): Date {
    return new Date(`${isoDate}T00:00:00.000Z`);
}

export function startOfNextDay(isoDate: string): Date {
    const date = startOfDay(isoDate);
    date.setUTCDate(date.getUTCDate() + 1);
    return date;
}

export function toIsoDate(date: Date): string {
    return date.toISOString().slice(0, 10);
}

// "Hoje" do ponto de vista de quem usa, não do servidor.
export function todayIn(timeZone: string, now = new Date()): string {
    return new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);
}

export function todayInBrazil(now = new Date()): string {
    return todayIn("America/Sao_Paulo", now);
}

export function addMonths(isoDate: string, months: number): string {
    const date = startOfDay(isoDate);
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + months);
    const lastDay = new Date(
        Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
    ).getUTCDate();
    date.setUTCDate(Math.min(day, lastDay));
    return toIsoDate(date);
}

// Quantos meses cheios cabem entre as duas datas (0 se `to` já passou).
export function monthsBetween(from: string, to: string): number {
    let months = 0;
    while (addMonths(from, months + 1) <= to) months++;
    return months;
}
