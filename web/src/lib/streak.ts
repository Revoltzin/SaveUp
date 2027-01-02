import { request } from "./api";
import { timeZoneParam } from "./dates";

export interface Streak {
    current: number;
    best: number;
    savedThisMonth: boolean;
    /** Meses no formato AAAA-MM. */
    thisMonth: string;
    months: string[];
}

export function getStreak() {
    return request<Streak>(`/streak?${timeZoneParam()}`);
}
