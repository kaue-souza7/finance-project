interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export function Card({ children, className = "", ...rest }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_1px_2px_rgba(15,23,42,0.04),0_20px_48px_-32px_rgba(15,23,42,0.35)] transition-shadow duration-300 dark:border-slate-700/60 dark:bg-slate-800/60 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_1px_2px_rgba(0,0,0,0.25),0_24px_56px_-36px_rgba(0,0,0,0.9)] ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className = "" }: CardProps) {
  return (
    <div className={`mb-1 flex items-center gap-2 ${className}`}>
      {children}
    </div>
  );
}

export function CardTitle({ children, className = "" }: CardProps) {
  return (
    <p
      className={`text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 ${className}`}
    >
      {children}
    </p>
  );
}

export function CardValue({ children, className = "" }: CardProps) {
  return (
    <p
      className={`text-2xl font-bold text-slate-900 dark:text-white ${className}`}
    >
      {children}
    </p>
  );
}
