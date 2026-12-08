import { beforeEach, describe, expect, it, vi } from "vitest";
import { expenseApi } from "./expense";
import { clearTokens, setTokens } from "./tokenStorage";
import type { ExpenseCategoryReport, ExpenseResponse } from "@/types/finance";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const planning = {
  id: "plan-1",
  user_id: "user-1",
  month: 6,
  year: 2026,
  expected_revenue: "0.00",
  expected_expenses: "0.00",
  planned_investment: "0.00",
  remaining_balance: "0.00",
  created_at: "2026-06-01T00:00:00Z",
  updated_at: "2026-06-01T00:00:00Z",
};

const expenses: ExpenseResponse[] = [
  {
    id: "exp-1",
    planning_id: "plan-1",
    category_id: "cat-1",
    category: "Alimentação",
    category_name: "Alimentação",
    category_color: "#f97316",
    category_icon: "utensils",
    description: "Mercado",
    amount: "100.00",
    recurrence: "once",
    due_date: "2026-06-05",
    paid: true,
    created_at: "2026-06-01T00:00:00Z",
    updated_at: "2026-06-01T00:00:00Z",
  },
  {
    id: "exp-2",
    planning_id: "plan-1",
    category_id: "cat-2",
    category: "Moradia",
    category_name: "Moradia",
    category_color: "#6366f1",
    category_icon: "home",
    description: "Aluguel",
    amount: "50.00",
    recurrence: "once",
    due_date: "2026-06-10",
    paid: false,
    created_at: "2026-06-01T00:00:00Z",
    updated_at: "2026-06-01T00:00:00Z",
  },
];

describe("expenseApi.report", () => {
  beforeEach(() => {
    clearTokens();
    vi.restoreAllMocks();
    setTokens("access-valido", "refresh-valido");
  });

  it("monta o relatório com os endpoints existentes quando a API responde 405", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 405 }))
      .mockResolvedValueOnce(jsonResponse([planning]))
      .mockResolvedValueOnce(jsonResponse(expenses));

    vi.stubGlobal("fetch", fetchMock);

    const report = await expenseApi.report(2026, 6);

    expect(report).toEqual({
      year: 2026,
      month: 6,
      total: "150.00",
      expense_count: 2,
      categories: [
        {
          category_id: "cat-1",
          name: "Alimentação",
          color: "#f97316",
          icon: "utensils",
          total: "100.00",
          percentage: 66.67,
          count: 1,
        },
        {
          category_id: "cat-2",
          name: "Moradia",
          color: "#6366f1",
          icon: "home",
          total: "50.00",
          percentage: 33.33,
          count: 1,
        },
      ],
      monthly_totals: [],
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("preenche os totais mensais na visão anual do fallback", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    const mayPlanning = { ...planning, id: "plan-2", month: 5 };
    const mayExpense: ExpenseResponse = {
      ...expenses[0],
      id: "exp-3",
      planning_id: "plan-2",
      amount: "25.00",
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 405 }))
      .mockResolvedValueOnce(jsonResponse([planning, mayPlanning]))
      .mockResolvedValueOnce(jsonResponse(expenses))
      .mockResolvedValueOnce(jsonResponse([mayExpense]));

    vi.stubGlobal("fetch", fetchMock);

    const report = await expenseApi.report(2026);

    expect(report.month).toBeNull();
    expect(report.total).toBe("175.00");
    expect(report.monthly_totals).toHaveLength(12);
    expect(report.monthly_totals[4].total).toBe("25.00");
    expect(report.monthly_totals[5].total).toBe("150.00");
    expect(report.monthly_totals[0].total).toBe("0.00");
  });

  it("usa o endpoint de relatório quando ele está disponível", async () => {
    const report: ExpenseCategoryReport = {
      year: 2026,
      month: 6,
      total: "100.00",
      expense_count: 1,
      categories: [
        {
          category_id: "cat-1",
          name: "Alimentação",
          color: "#f97316",
          icon: "utensils",
          total: "100.00",
          percentage: 100,
          count: 1,
        },
      ],
      monthly_totals: [],
    };
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(report));
    vi.stubGlobal("fetch", fetchMock);

    const result = await expenseApi.report(2026, 6);

    expect(result).toEqual(report);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
