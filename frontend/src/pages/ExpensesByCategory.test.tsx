import type { ReactNode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ExpensesByCategory } from "./ExpensesByCategory";
import { expenseApi } from "@/services/expense";
import type { ExpenseCategoryReport } from "@/types/finance";

vi.mock("@/services/expense", () => ({
  expenseApi: {
    report: vi.fn(),
  },
}));

vi.mock("recharts", () => ({
  ResponsiveContainer: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  PieChart: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Pie: () => null,
  Cell: () => null,
  Tooltip: () => null,
  BarChart: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
}));

const mockedReport = vi.mocked(expenseApi.report);

const monthReport: ExpenseCategoryReport = {
  year: 2026,
  month: 6,
  total: "1500.00",
  expense_count: 4,
  categories: [
    {
      category_id: "category-1",
      name: "Alimentação",
      color: "#f97316",
      icon: "utensils",
      total: "900.00",
      percentage: 60,
      count: 3,
    },
    {
      category_id: "category-2",
      name: "Moradia",
      color: "#6366f1",
      icon: "home",
      total: "600.00",
      percentage: 40,
      count: 1,
    },
  ],
  monthly_totals: [],
};

const yearReport: ExpenseCategoryReport = {
  year: 2026,
  month: null,
  total: "1700.00",
  expense_count: 5,
  categories: [
    {
      category_id: "category-1",
      name: "Alimentação",
      color: "#f97316",
      icon: "utensils",
      total: "1100.00",
      percentage: 64.71,
      count: 4,
    },
    {
      category_id: "category-2",
      name: "Moradia",
      color: "#6366f1",
      icon: "home",
      total: "600.00",
      percentage: 35.29,
      count: 1,
    },
  ],
  monthly_totals: Array.from({ length: 12 }, (_, index) => ({
    month: index + 1,
    total: index === 0 ? "1300.00" : index === 1 ? "400.00" : "0.00",
  })),
};

const emptyReport: ExpenseCategoryReport = {
  year: 2026,
  month: 6,
  total: "0.00",
  expense_count: 0,
  categories: [],
  monthly_totals: [],
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/gastos-por-categoria?month=6&year=2026"]}>
      <ExpensesByCategory />
    </MemoryRouter>,
  );
}

describe("ExpensesByCategory", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedReport.mockImplementation(async (_year, month) =>
      month === undefined ? yearReport : monthReport,
    );
  });

  it("carrega o mês selecionado e lista as categorias com participação", async () => {
    renderPage();

    expect((await screen.findAllByText("Alimentação")).length).toBeGreaterThan(
      0,
    );
    expect(screen.getByText("Moradia")).toBeInTheDocument();
    expect(screen.getAllByText("R$ 1.500,00").length).toBeGreaterThan(0);
    expect(screen.getByText("4 lançamentos · 2 categorias")).toBeInTheDocument();
    expect(screen.getByText("60%")).toBeInTheDocument();
    expect(screen.getByText("40%")).toBeInTheDocument();
    expect(mockedReport).toHaveBeenCalledWith(2026, 6);
  });

  it("alterna para a visão anual e mostra a evolução mensal", async () => {
    renderPage();

    await screen.findByText("Categorias do período");
    fireEvent.click(screen.getByRole("button", { name: "Ano" }));

    expect(await screen.findByText("Gastos por mês")).toBeInTheDocument();
    expect(screen.getAllByText("R$ 1.700,00").length).toBeGreaterThan(0);
    expect(
      screen.getByText("2 meses com gasto"),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(mockedReport).toHaveBeenCalledWith(2026, undefined);
    });
  });

  it("navega para o mês anterior", async () => {
    renderPage();

    await screen.findByText("Categorias do período");
    fireEvent.click(screen.getByRole("button", { name: "Mês anterior" }));

    await waitFor(() => {
      expect(mockedReport).toHaveBeenCalledWith(2026, 5);
    });
  });

  it("mostra o estado vazio com atalho para transações", async () => {
    mockedReport.mockResolvedValue(emptyReport);

    renderPage();

    expect(
      await screen.findByText("Nenhum gasto neste período"),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ir para transações" })).toHaveAttribute(
      "href",
      "/transactions?month=6&year=2026",
    );
  });
});
