import type { ReactNode } from 'react';

export function EmptyState({ icon, title, children, action }: { icon: string; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-50 text-4xl dark:bg-emerald-400/10" aria-hidden>
        {icon}
      </div>
      <h3 className="mt-4 text-lg font-semibold">{title}</h3>
      {children && <p className="mt-1.5 max-w-xs text-[0.95rem] text-slate-600 dark:text-slate-400">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
