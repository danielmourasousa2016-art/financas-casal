import { Link } from 'react-router-dom';
import { formatMoney } from '../lib/format';
import { incomeKind, type Income, type Profile } from '../lib/types';
import { IconClock } from './Icons';

interface Props {
  income: Income;
  member?: Profile;
  showDate?: string;
}

export function IncomeRow({ income, member, showDate }: Props) {
  const kind = incomeKind(income.kind);
  const pending = income._pending === 1;
  return (
    <Link
      to={`/entrada/${income.id}`}
      className="flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-slate-100 active:bg-slate-100 dark:hover:bg-slate-800 dark:active:bg-slate-800"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xl dark:bg-emerald-950" aria-hidden>
        {kind.icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{income.description}</span>
        <span className="block truncate text-sm text-slate-500 dark:text-slate-400">
          {[kind.label, member?.display_name, showDate].filter(Boolean).join(' · ')}
        </span>
      </span>
      <span className="text-right">
        <span className="block font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">+ {formatMoney(income.amount_cents)}</span>
        {pending && (
          <span className="inline-flex items-center gap-0.5 text-xs font-medium text-amber-700 dark:text-amber-400" title="Ainda não sincronizado">
            <IconClock width={12} height={12} /> não sincronizado
          </span>
        )}
      </span>
    </Link>
  );
}
