import { api } from "./api";
import type {
  ExpenseCategoryReport,
  ExpenseCreate,
  ExpenseResponse,
  ExpenseUpdate,
} from "@/types/finance";

export const expenseApi = {
  list: (planningId: string) =>
    api.get<ExpenseResponse[]>(`/expenses/?planning_id=${planningId}`),

  report: (year: number, month?: number) =>
    api.get<ExpenseCategoryReport>(
      `/expenses/report?year=${year}${month ? `&month=${month}` : ""}`,
    ),

  create: (data: ExpenseCreate) => api.post<ExpenseResponse>("/expenses/", data),

  update: (id: string, data: ExpenseUpdate) =>
    api.put<ExpenseResponse>(`/expenses/${id}`, data),

  delete: (id: string) => api.delete(`/expenses/${id}`),

  copyFromPrevious: (month: number, year: number) =>
    api.post<ExpenseResponse[]>(`/expenses/copy-from/${month}/${year}`),
};
