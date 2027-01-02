// Roda com os testes da API (`npm test` na raiz), que já têm o Vitest.
import { describe, expect, it } from "vitest";

import type { Goal } from "./goals";
import { buildReminders } from "./reminders";

const today = "2027-01-10";

const goal = (overrides: Partial<Goal> = {}): Goal => ({
    id: "g",
    name: "Viagem",
    target: 100_000,
    saved: 10_000,
    deadline: null,
    ...overrides,
});

const build = (overrides: Partial<Parameters<typeof buildReminders>[0]> = {}) =>
    buildReminders({
        today,
        goals: [],
        streak: undefined,
        budgets: {},
        spending: [],
        ...overrides,
    });

const streak = (savedThisMonth: boolean) => ({
    current: 0,
    best: 0,
    savedThisMonth,
    thisMonth: "2027-01",
    months: [],
});

// O formato de moeda usa um espaço que não quebra linha.
const plain = (text = "") => text.replace(/\u00a0/g, " ");

describe("prazo das metas", () => {
    it.each([
        ["2027-01-09", "expired", "O prazo de Viagem terminou"],
        ["2027-01-10", "urgent", "O prazo de Viagem termina hoje"],
        ["2027-01-11", "urgent", "O prazo de Viagem termina amanhã"],
        ["2027-01-17", "urgent", "Faltam 7 dias para o prazo de Viagem"],
        ["2027-01-18", "soon", "Faltam 8 dias para o prazo de Viagem"],
        ["2027-02-09", "soon", "Faltam 30 dias para o prazo de Viagem"],
    ])("prazo em %s", (deadline, kind, title) => {
        const [reminder, ...rest] = build({ goals: [goal({ deadline })] });

        expect(reminder).toMatchObject({ id: `${kind}:g:${deadline}`, title });
        expect(rest).toEqual([]);
    });

    it("não lembra de prazo distante nem de meta alcançada", () => {
        expect(build({ goals: [goal({ deadline: "2027-02-10" })] })).toEqual([]);
        expect(build({ goals: [goal({ deadline: today, saved: 100_000 })] })).toEqual([]);
    });
});

describe("limites de gastos", () => {
    const spend = (amount: number) =>
        build({
            budgets: { c: 50_000 },
            spending: [
                { categoryId: "c", name: "Mercado", amount },
                { categoryId: "sem-limite", name: "Lazer", amount: 900_000 },
            ],
        });

    it.each([
        [40_000, "near", "Restam R$ 100,00 até o fim do mês."],
        [50_000, "near", "Você já usou os R$ 500,00 planejados."],
        [50_001, "over", "São R$ 0,01 acima dos R$ 500,00 planejados."],
    ])("gasto de %i centavos", (amount, kind, detail) => {
        const reminders = spend(amount);

        expect(reminders.map(({ id }) => id)).toEqual([`${kind}:c:2027-01`]);
        expect(plain(reminders[0]?.detail)).toBe(detail);
    });

    it("não lembra abaixo de 80% do limite", () => {
        expect(spend(39_999)).toEqual([]);
    });
});

describe("aporte do mês", () => {
    it("só aparece em mês sem aporte", () => {
        expect(build({ goals: [goal()], streak: streak(true) })).toEqual([]);
        expect(build({ goals: [goal()], streak: streak(false) })).toHaveLength(1);
    });

    it.each([
        // Dois aportes: 10 de janeiro e 10 de fevereiro.
        ["2027-03-05", "R$ 450,00"],
        // Três, contando 10 de março. R$ 900 em três partes.
        ["2027-03-10", "R$ 300,00"],
    ])("sugere um valor mensal que chega à meta em %s", (deadline, monthly) => {
        const [reminder] = build({ goals: [goal({ deadline })], streak: streak(false) });

        expect(plain(reminder?.detail)).toContain(`guarde ${monthly} por mês`);
    });

    it("arredonda o valor mensal para cima, sem passar do que falta", () => {
        const monthlyFor = (saved: number) =>
            plain(
                build({
                    goals: [goal({ target: 1000, saved, deadline: "2027-04-10" })],
                    streak: streak(false),
                })[0]?.detail,
            );

        expect(monthlyFor(1)).toContain("R$ 3,00");
        expect(monthlyFor(890)).toContain("R$ 1,00");
        expect(monthlyFor(899)).toContain("R$ 1,00");
    });
});

it("ordena do mais urgente para o menos urgente", () => {
    const ids = build({
        goals: [
            goal({ id: "comum" }),
            goal({ id: "quase", saved: 90_000 }),
            goal({ id: "breve", deadline: "2027-01-30" }),
            goal({ id: "urgente", deadline: "2027-01-12" }),
            goal({ id: "vencida", deadline: "2027-01-01" }),
        ],
        streak: streak(false),
        budgets: { c: 100 },
        spending: [{ categoryId: "c", name: "Mercado", amount: 200 }],
    }).map(({ id }) => id.split(":").slice(0, 2).join(":"));

    expect(ids).toEqual([
        "expired:vencida",
        "urgent:urgente",
        "over:c",
        "soon:breve",
        "almost:quase",
        "month:comum",
    ]);
});
