import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  PieChart as PieChartIcon,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card } from "@/components/Card";
import { Skeleton } from "@/components/Skeleton";
import { expenseApi } from "@/services/expense";
import type {
  CategoryReportItem,
  ExpenseCategoryReport,
} from "@/types/finance";
import { getCategoryIcon } from "@/utils/categoryIcons";
import { getCurrentMonth, MONTHS, nextMonth, prevMonth } from "@/utils/date";
import { formatBrl } from "@/utils/format";

const MONTHS_SHORT = [
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
  "Jul", "Ago", "Set", "Out", "Nov", "Dez",
];

const FALLBACK_COLORS = [
  "#6366f1", "#f59e0b", "#06b6d4", "#8b5cf6", "#10b981",
  "#ef4444", "#3b82f6", "#64748b",
];

const MIN_YEAR = 2020;
const MAX_YEAR = 2100;

const TOOLTIP_STYLE = {
  borderRadius: "12px",
  border: "1px solid rgba(148, 163, 184, 0.3)",
  fontSize: "12px",
};

type ReportMode = "month" | "year";

interface ChartCategory extends CategoryReportItem {
  numericTotal: number;
  color: string;
  percentage: number;
}

function parseIntParam(
  value: string | null,
  min: number,
  max: number,
): number | null {
  if (!value) return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max
    ? parsed
    : null;
}

function tint(hex: string): string {
  return /^#[0-9a-f]{6}$/i.test(hex) ? `${hex}1f` : "rgba(99, 102, 241, 0.12)";
}

function formatPercentage(value: number): string {
  if (value < 1) return "<1%";
  return `${Math.round(value)}%`;
}

function ReportSkeleton() {
  return (
    <div
      className="space-y-3"
      role="status"
      aria-label="Carregando gastos por categoria"
    >
      <Card>
        <Skeleton className="h-3 w-28" />
        <Skeleton className="mt-3 h-8 w-40" />
        <Skeleton className="mt-3 h-3 w-52 max-w-full" />
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      </Card>
      <Card>
        <Skeleton className="h-3 w-40" />
        <Skeleton className="mx-auto mt-4 h-44 w-44 rounded-full" />
      </Card>
      <Card>
        <Skeleton className="h-3 w-32" />
        <div className="mt-4 space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </Card>
    </div>
  );
}

function ErrorCard({ onRetry }: { onRetry: () => void }) {
  return (
    <Card>
      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <AlertCircle size={28} className="text-rose-500" />
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Não foi possível carregar os gastos por categoria.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 text-sm font-medium text-white hover:from-indigo-700 hover:to-violet-700"
        >
          <RefreshCw size={14} />
          Tentar novamente
        </button>
      </div>
    </Card>
  );
}

function EmptyState({ transactionsHref }: { transactionsHref: string }) {
  return (
    <Card>
      <div className="flex flex-col items-center gap-3 py-8 text-center">
        <div className="rounded-2xl bg-indigo-100 p-3 text-indigo-500 dark:bg-indigo-900/40 dark:text-indigo-300">
          <PieChartIcon size={26} />
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Nenhum gasto neste período
          </p>
          <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Lance despesas para ver a distribuição por categoria e a evolução
            dos seus gastos.
          </p>
        </div>
        <Link
          to={transactionsHref}
          className="mt-1 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 text-xs font-semibold text-white hover:from-indigo-700 hover:to-violet-700"
        >
          Ir para transações
        </Link>
      </div>
    </Card>
  );
}

interface SummaryCardProps {
  data: ExpenseCategoryReport;
  total: number;
  categories: ChartCategory[];
  mode: ReportMode;
  activeMonths: number;
}

function SummaryCard({
  data,
  total,
  categories,
  mode,
  activeMonths,
}: SummaryCardProps) {
  const topCategory = categories[0];
  const average =
    mode === "year"
      ? activeMonths > 0
        ? total / activeMonths
        : 0
      : data.expense_count > 0
        ? total / data.expense_count
        : 0;

  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total no período
          </p>
          <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {formatBrl(total)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {data.expense_count}{" "}
            {data.expense_count === 1 ? "lançamento" : "lançamentos"} ·{" "}
            {categories.length}{" "}
            {categories.length === 1 ? "categoria" : "categorias"}
          </p>
        </div>
        <div className="shrink-0 rounded-xl bg-indigo-100 p-2.5 text-indigo-600 dark:bg-indigo-900/40 dark:text-indigo-300">
          <Wallet size={20} />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="min-w-0 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-700/40">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Maior categoria
          </p>
          <p className="mt-0.5 truncate text-sm font-semibold text-slate-900 dark:text-white">
            {topCategory?.name ?? "—"}
          </p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
            {topCategory ? formatBrl(topCategory.numericTotal) : "Sem gastos"}
          </p>
        </div>
        <div className="min-w-0 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-700/40">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {mode === "year" ? "Média por mês ativo" : "Média por lançamento"}
          </p>
          <p className="mt-0.5 truncate text-sm font-semibold text-slate-900 dark:text-white">
            {formatBrl(average)}
          </p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
            {mode === "year"
              ? `${activeMonths} ${activeMonths === 1 ? "mês" : "meses"} com gasto`
              : "no período"}
          </p>
        </div>
      </div>
    </Card>
  );
}

function DistributionCard({
  categories,
  total,
}: {
  categories: ChartCategory[];
  total: number;
}) {
  return (
    <Card>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Distribuição por categoria
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Participação de cada categoria no total
          </p>
        </div>
        <PieChartIcon
          size={18}
          className="shrink-0 text-slate-400 dark:text-slate-500"
        />
      </div>

      <div
        className="relative mx-auto mt-2 h-56 w-full max-w-[260px]"
        role="img"
        aria-label={`Distribuição dos gastos: ${categories
          .map(
            (category) =>
              `${category.name} ${formatBrl(category.numericTotal)} (${formatPercentage(category.percentage)})`,
          )
          .join("; ")}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={categories}
              dataKey="numericTotal"
              nameKey="name"
              innerRadius="62%"
              outerRadius="88%"
              paddingAngle={2}
              stroke="none"
            >
              {categories.map((category) => (
                <Cell
                  key={category.category_id ?? category.name}
                  fill={category.color}
                />
              ))}
            </Pie>
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              formatter={(value) => [formatBrl(Number(value)), "Gasto"]}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total
          </span>
          <span className="mt-0.5 max-w-[120px] truncate text-sm font-bold text-slate-900 dark:text-white">
            {formatBrl(total)}
          </span>
        </div>
      </div>
    </Card>
  );
}

function MonthlyChartCard({
  data,
  month,
  year,
}: {
  data: { month: number; label: string; fullLabel: string; total: number }[];
  month: number;
  year: number;
}) {
  const summary = data
    .filter((item) => item.total > 0)
    .map((item) => `${item.fullLabel}: ${formatBrl(item.total)}`)
    .join("; ");

  return (
    <Card>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Gastos por mês
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Total lançado em cada mês do ano
          </p>
        </div>
      </div>

      <div
        className="mt-3 h-52"
        role="img"
        aria-label={`Gastos por mês em ${year}: ${summary || "nenhum gasto"}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 4, right: 4, bottom: 0, left: -16 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="currentColor"
              className="text-slate-200 dark:text-slate-700"
            />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11 }}
              interval={0}
              tickLine={false}
              axisLine={false}
              stroke="currentColor"
              className="text-slate-500 dark:text-slate-400"
            />
            <YAxis
              tick={{ fontSize: 11 }}
              width={42}
              tickLine={false}
              axisLine={false}
              stroke="currentColor"
              className="text-slate-500 dark:text-slate-400"
              tickFormatter={(value: number) =>
                value >= 1000
                  ? `${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`
                  : String(value)
              }
            />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              formatter={(value) => [formatBrl(Number(value)), "Gasto"]}
              labelFormatter={(label) =>
                data.find((item) => item.label === label)?.fullLabel ?? label
              }
            />
            <Bar dataKey="total" radius={[5, 5, 0, 0]}>
              {data.map((item) => (
                <Cell
                  key={item.month}
                  fill={item.month === month ? "#4f46e5" : "#a5b4fc"}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

function CategoryListCard({ categories }: { categories: ChartCategory[] }) {
  return (
    <Card>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Categorias do período
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Da maior para a menor
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500 dark:bg-slate-700/60 dark:text-slate-400">
          {categories.length}
        </span>
      </div>

      <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-700/60">
        {categories.map((category) => (
          <li
            key={category.category_id ?? category.name}
            className="py-3 first:pt-2 last:pb-0"
          >
            <div className="flex items-center gap-3">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: tint(category.color),
                  color: category.color,
                }}
                aria-hidden="true"
              >
                {getCategoryIcon(category.icon ?? "", 18, category.color) ?? (
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: category.color }}
                  />
                )}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-700 dark:text-slate-200">
                      {category.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {category.count}{" "}
                      {category.count === 1 ? "lançamento" : "lançamentos"}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold text-slate-900 dark:text-white">
                    {formatBrl(category.numericTotal)}
                  </p>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-1.5 flex-1 rounded-full bg-slate-100 dark:bg-slate-700/60">
                    <div
                      className="h-1.5 rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(100, category.percentage)}%`,
                        backgroundColor: category.color,
                      }}
                    />
                  </div>
                  <span className="w-9 shrink-0 text-right text-[11px] text-slate-500 dark:text-slate-400">
                    {formatPercentage(category.percentage)}
                  </span>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function ExpensesByCategory() {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentDate = getCurrentMonth();

  const month =
    parseIntParam(searchParams.get("month"), 1, 12) ?? currentDate.month;
  const year =
    parseIntParam(searchParams.get("year"), MIN_YEAR, MAX_YEAR) ??
    currentDate.year;
  const mode: ReportMode =
    searchParams.get("view") === "year" ? "year" : "month";

  const [data, setData] = useState<ExpenseCategoryReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const updateParams = useCallback(
    (updates: Record<string, string>) => {
      const next = new URLSearchParams(searchParams);
      for (const [key, value] of Object.entries(updates)) {
        next.set(key, value);
      }
      setSearchParams(next);
    },
    [searchParams, setSearchParams],
  );

  const handleMode = (nextMode: ReportMode) => {
    updateParams({ view: nextMode });
  };

  const prevDisabled =
    mode === "year" ? year <= MIN_YEAR : month === 1 && year <= MIN_YEAR;
  const nextDisabled =
    mode === "year" ? year >= MAX_YEAR : month === 12 && year >= MAX_YEAR;

  const handlePrev = () => {
    if (mode === "year") {
      updateParams({ year: String(Math.max(MIN_YEAR, year - 1)) });
      return;
    }
    const target = prevMonth(month, year);
    if (target.year < MIN_YEAR) return;
    updateParams({
      month: String(target.month),
      year: String(target.year),
    });
  };

  const handleNext = () => {
    if (mode === "year") {
      updateParams({ year: String(Math.min(MAX_YEAR, year + 1)) });
      return;
    }
    const target = nextMonth(month, year);
    if (target.year > MAX_YEAR) return;
    updateParams({
      month: String(target.month),
      year: String(target.year),
    });
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await expenseApi.report(
        year,
        mode === "month" ? month : undefined,
      );
      setData(result);
    } catch {
      setError("Não foi possível carregar os gastos por categoria.");
    } finally {
      setLoading(false);
    }
  }, [mode, month, year]);

  useEffect(() => {
    void load();
  }, [load]);

  const total = data ? Number(data.total) : 0;

  const categories = useMemo<ChartCategory[]>(() => {
    if (!data) return [];
    const totalValue = Number(data.total);
    return data.categories.map((category, index) => {
      const numericTotal = Number(category.total);
      const color =
        category.color || FALLBACK_COLORS[index % FALLBACK_COLORS.length];
      return {
        ...category,
        numericTotal,
        color,
        percentage:
          category.percentage > 0
            ? category.percentage
            : totalValue > 0
              ? (numericTotal / totalValue) * 100
              : 0,
      };
    });
  }, [data]);

  const monthlyData = useMemo(
    () =>
      data?.monthly_totals.map((item) => ({
        month: item.month,
        label: MONTHS_SHORT[item.month - 1],
        fullLabel: MONTHS[item.month - 1],
        total: Number(item.total),
      })) ?? [],
    [data],
  );

  const activeMonths = monthlyData.filter((item) => item.total > 0).length;
  const periodLabel =
    mode === "year" ? String(year) : `${MONTHS[month - 1]} de ${year}`;
  const transactionsHref = `/transactions?month=${month}&year=${year}`;

  return (
    <section className="mx-auto max-w-3xl pb-6">
      <header className="mb-4 flex items-start gap-2">
        <Link
          to="/"
          aria-label="Voltar para o dashboard"
          className="-ml-1.5 mt-0.5 flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <ArrowLeft size={20} />
        </Link>
        <div className="min-w-0 flex-1 pt-0.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Gastos por categoria
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Entenda para onde seu dinheiro foi.
          </p>
        </div>
      </header>

      <div className="mb-3 space-y-2">
        <div
          className="grid grid-cols-2 gap-1 rounded-2xl border border-slate-200/80 bg-white p-1 dark:border-slate-700/60 dark:bg-slate-800/60"
          role="group"
          aria-label="Visualização do período"
        >
          <button
            type="button"
            onClick={() => handleMode("month")}
            aria-pressed={mode === "month"}
            className={`min-h-[44px] rounded-xl text-xs font-semibold transition-colors ${
              mode === "month"
                ? "bg-indigo-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_8px_20px_-12px_rgba(79,70,229,0.65)]"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700/60"
            }`}
          >
            Mês
          </button>
          <button
            type="button"
            onClick={() => handleMode("year")}
            aria-pressed={mode === "year"}
            className={`min-h-[44px] rounded-xl text-xs font-semibold transition-colors ${
              mode === "year"
                ? "bg-indigo-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_8px_20px_-12px_rgba(79,70,229,0.65)]"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700/60"
            }`}
          >
            Ano
          </button>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-1.5 dark:border-slate-700/60 dark:bg-slate-800/60">
          <button
            type="button"
            onClick={handlePrev}
            disabled={prevDisabled}
            aria-label={mode === "year" ? "Ano anterior" : "Mês anterior"}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-transparent dark:text-slate-400 dark:hover:bg-slate-700/60"
          >
            <ChevronLeft size={22} />
          </button>
          <span className="select-none text-sm font-semibold text-slate-900 dark:text-white">
            {periodLabel}
          </span>
          <button
            type="button"
            onClick={handleNext}
            disabled={nextDisabled}
            aria-label={mode === "year" ? "Próximo ano" : "Próximo mês"}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-transparent dark:text-slate-400 dark:hover:bg-slate-700/60"
          >
            <ChevronRight size={22} />
          </button>
        </div>
      </div>

      {error ? (
        <ErrorCard onRetry={load} />
      ) : loading && !data ? (
        <ReportSkeleton />
      ) : data ? (
        <div
          className={`space-y-3 transition-opacity duration-200 ${
            loading ? "opacity-60" : "opacity-100"
          }`}
        >
          <SummaryCard
            data={data}
            total={total}
            categories={categories}
            mode={mode}
            activeMonths={activeMonths}
          />

          {categories.length === 0 ? (
            <EmptyState transactionsHref={transactionsHref} />
          ) : (
            <>
              <DistributionCard categories={categories} total={total} />
              {mode === "year" && (
                <MonthlyChartCard
                  data={monthlyData}
                  month={month}
                  year={year}
                />
              )}
              <CategoryListCard categories={categories} />
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}
