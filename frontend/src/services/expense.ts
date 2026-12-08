import { centsToDecimalString, decimalStringToCents } from "@/utils/format";
import { ApiError, api } from "./api";
import { planningApi } from "./planning";
import type {
  CategoryReportItem,
  ExpenseCategoryReport,
  ExpenseCreate,
  ExpenseResponse,
  ExpenseUpdate,
} from "@/types/finance";

type CategoryAccumulator = {
  category_id: string | null;
  name: string;
  color: string | null;
  icon: string | null;
  cents: number;
  count: number;
};

async function buildReportFromExistingEndpoints(
  year: number,
  month?: number,
): Promise<ExpenseCategoryReport> {
  const plannings = await planningApi.list();
  const selectedPlannings = plannings.filter(
    (planning) =>
      planning.year === year &&
      (month === undefined || planning.month === month),
  );

  const expensesByPlanning = await Promise.all(
    selectedPlannings.map(async (planning) => ({
      planning,
      expenses: await api.get<ExpenseResponse[]>(
        `/expenses/?planning_id=${planning.id}`,
      ),
    })),
  );

  const monthlyCents = Array.from({ length: 12 }, () => 0);
  const grouped = new Map<string, CategoryAccumulator>();
  let totalCents = 0;
  let expenseCount = 0;

  for (const { planning, expenses } of expensesByPlanning) {
    for (const expense of expenses) {
      const cents = decimalStringToCents(expense.amount);
      totalCents += cents;
      expenseCount += 1;
      monthlyCents[planning.month - 1] += cents;

      const key =
        expense.category_id ?? expense.category_name ?? expense.category;
      const existing = grouped.get(key);

      if (existing) {
        existing.cents += cents;
        existing.count += 1;
      } else {
        grouped.set(key, {
          category_id: expense.category_id ?? null,
          name: expense.category_name ?? expense.category,
          color: expense.category_color ?? null,
          icon: expense.category_icon ?? null,
          cents,
          count: 1,
        });
      }
    }
  }

  const categories: CategoryReportItem[] = Array.from(grouped.values())
    .sort(
      (a, b) =>
        b.cents - a.cents ||
        (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
    )
    .map((category) => ({
      category_id: category.category_id,
      name: category.name,
      color: category.color,
      icon: category.icon,
      total: centsToDecimalString(category.cents),
      percentage:
        totalCents > 0
          ? Math.round((category.cents / totalCents) * 10000) / 100
          : 0,
      count: category.count,
    }));

  return {
    year,
    month: month ?? null,
    total: centsToDecimalString(totalCents),
    expense_count: expenseCount,
    categories,
    monthly_totals:
      month === undefined
        ? monthlyCents.map((cents, index) => ({
            month: index + 1,
            total: centsToDecimalString(cents),
          }))
        : [],
  };
}

export const expenseApi = {
  list: (planningId: string) =>
    api.get<ExpenseResponse[]>(`/expenses/?planning_id=${planningId}`),

  report: async (year: number, month?: number) => {
    try {
      return await api.get<ExpenseCategoryReport>(
        `/expenses/report?year=${year}${month ? `&month=${month}` : ""}`,
      );
    } catch (error) {
      // Compatibilidade com deploys antigos da API, que ainda não expõem
      // /expenses/report. O relatório é montado com os endpoints existentes.
      if (error instanceof ApiError && error.status === 405) {
        return buildReportFromExistingEndpoints(year, month);
      }
      throw error;
    }
  },

  create: (data: ExpenseCreate) => api.post<ExpenseResponse>("/expenses/", data),

  update: (id: string, data: ExpenseUpdate) =>
    api.put<ExpenseResponse>(`/expenses/${id}`, data),

  delete: (id: string) => api.delete(`/expenses/${id}`),

  copyFromPrevious: (month: number, year: number) =>
    api.post<ExpenseResponse[]>(`/expenses/copy-from/${month}/${year}`),
};
