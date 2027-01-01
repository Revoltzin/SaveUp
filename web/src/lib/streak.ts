import { request } from "./api";

export interface Streak {
    current: number;
    best: number;
    savedThisMonth: boolean;
    /** Meses no formato AAAA-MM. */
    thisMonth: string;
    months: string[];
}

export function getStreak() {
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    return request<Streak>(`/streak?timeZone=${encodeURIComponent(timeZone)}`);
}
