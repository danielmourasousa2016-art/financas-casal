import type { ReactNode } from 'react';

export function EmptyState({ icon, title, children, action }: { icon: string; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <div className="text-5xl" aria-hidden>
        {icon}
      </div>
      <h3 className="mt-3 text-lg font-semibold">{title}</h3>
      {children && <p className="mt-1 max-w-xs text-slate-600 dark:text-slate-400">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
