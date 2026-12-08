import { CalendarCheck, ChevronRight, Wallet } from "lucide-react";
import { Link } from "react-router-dom";

interface QuickActionsProps {
  planningSubtitle: string;
  transactionsSubtitle: string;
  transactionsHref: string;
}

const actionCardClass =
  "group flex min-h-[92px] min-w-0 flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_1px_2px_rgba(15,23,42,0.04),0_18px_40px_-30px_rgba(15,23,42,0.3)] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-slate-50/60 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_2px_4px_rgba(15,23,42,0.05),0_24px_48px_-28px_rgba(15,23,42,0.35)] active:translate-y-0 active:scale-[0.99] dark:border-slate-700/60 dark:bg-slate-800/50 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_18px_40px_-30px_rgba(0,0,0,0.8)] dark:hover:bg-slate-800/70";

export function QuickActions({
  planningSubtitle,
  transactionsSubtitle,
  transactionsHref,
}: QuickActionsProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Link
        to="/plannings"
        className={actionCardClass}
      >
        <div className="flex items-center justify-between">
          <span className="rounded-lg bg-indigo-100 p-1.5 text-indigo-600 dark:bg-indigo-900/40 dark:text-indigo-300">
            <CalendarCheck size={17} />
          </span>
          <ChevronRight
            size={15}
            className="text-slate-300 transition-transform group-hover:translate-x-0.5 dark:text-slate-600"
          />
        </div>
        <div className="mt-2 min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
            Planejamentos
          </p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
            {planningSubtitle}
          </p>
        </div>
      </Link>

      <Link
        to={transactionsHref}
        className={actionCardClass}
      >
        <div className="flex items-center justify-between">
          <span className="rounded-lg bg-violet-100 p-1.5 text-violet-600 dark:bg-violet-900/40 dark:text-violet-300">
            <Wallet size={17} />
          </span>
          <ChevronRight
            size={15}
            className="text-slate-300 transition-transform group-hover:translate-x-0.5 dark:text-slate-600"
          />
        </div>
        <div className="mt-2 min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
            Transações
          </p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
            {transactionsSubtitle}
          </p>
        </div>
      </Link>
    </div>
  );
}
