import type { Contribution, Goal } from "./goals";

const STEPS = [25, 50, 75, 100];

export interface Milestone {
    percent: number;
    /** Quanto é preciso guardar, em centavos. */
    amount: number;
    /** Data do aporte que alcançou o marco. */
    reachedAt: string | undefined;
}

const amountFor = (percent: number, target: number) => Math.ceil((target * percent) / 100);

/** Calculados pelos aportes: mudar o valor da meta ou remover um aporte também muda os marcos. */
export function milestonesOf(target: number, contributions: Contribution[]): Milestone[] {
    const oldestFirst = contributions.toSorted((a, b) => a.createdAt.localeCompare(b.createdAt));

    return STEPS.map((percent) => {
        const amount = amountFor(percent, target);
        let saved = 0;
        const reached = oldestFirst.find((contribution) => {
            saved += contribution.amount;
            return saved >= amount;
        });
        return { percent, amount, reachedAt: reached?.createdAt };
    });
}

/** O maior marco que este aporte alcança, se houver. */
export function milestoneReached({ target, saved }: Goal, contribution: number) {
    return STEPS.findLast((percent) => {
        const amount = amountFor(percent, target);
        return saved < amount && saved + contribution >= amount;
    });
}
