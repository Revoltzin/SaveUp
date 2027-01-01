import { describe, it, expect } from "vitest";
import { simulateSavings } from "../src/services/insight.service";
import { addMonths, monthsBetween } from "../src/utils/date";

const base = { targetAmount: 1000, currentAmount: 0, annualRatePercent: 0, today: "2027-01-31" };

describe("simulateSavings", () => {
    it("calcula o prazo de um aporte mensal sem juros", () => {
        expect(simulateSavings({ ...base, monthlyAmount: 300 })).toEqual({
            withMonthlyAmount: { monthsToReach: 4, estimatedDate: "2027-05-31" },
        });
    });

    it("calcula o aporte necessário até o prazo, arredondando para cima", () => {
        const result = simulateSavings({ ...base, currentAmount: 100, deadline: "2027-07-31" });
        expect(result.withDeadline).toEqual({
            monthsAvailable: 6,
            requiredMonthlyAmount: "150.00",
        });

        const uneven = simulateSavings({ ...base, deadline: "2027-04-30" });
        expect(uneven.withDeadline?.requiredMonthlyAmount).toBe("333.34");
    });

    it("com juros, o aporte calculado para o prazo de fato atinge a meta", () => {
        const input = { ...base, targetAmount: 10_000, annualRatePercent: 12 };
        const { withDeadline } = simulateSavings({ ...input, deadline: "2028-01-31" });
        const monthlyAmount = Number(withDeadline?.requiredMonthlyAmount);

        expect(monthlyAmount).toBeLessThan(10_000 / 12);
        expect(simulateSavings({ ...input, monthlyAmount }).withMonthlyAmount?.monthsToReach).toBe(
            12,
        );
    });

    it("trata prazo vencido, meta já atingida e aporte que nunca chega", () => {
        const late = simulateSavings({ ...base, deadline: "2026-12-31" });
        expect(late.withDeadline).toEqual({ monthsAvailable: 0, requiredMonthlyAmount: null });

        const done = simulateSavings({ ...base, currentAmount: 1000, monthlyAmount: 10 });
        expect(done.withMonthlyAmount?.monthsToReach).toBe(0);

        const never = simulateSavings({ ...base, monthlyAmount: 0.01 });
        expect(never.withMonthlyAmount?.monthsToReach).toBeNull();
    });
});

describe("datas", () => {
    it("não pula mês quando o dia não existe no mês seguinte", () => {
        expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
        expect(monthsBetween("2027-01-31", "2027-02-28")).toBe(1);
        expect(monthsBetween("2027-01-15", "2027-02-14")).toBe(0);
    });
});
