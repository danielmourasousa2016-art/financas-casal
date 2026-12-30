import { Link } from 'react-router-dom';
import { formatMoney } from '../lib/format';
import { paymentLabel, type Category, type Expense, type Profile } from '../lib/types';
import { IconClock } from './Icons';

interface Props {
  expense: Expense;
  category?: Category;
  member?: Profile;
  showDate?: string;
}

export function ExpenseRow({ expense, category, member, showDate }: Props) {
  const pending = expense._pending === 1;
  return (
    <Link
      to={`/gasto/${expense.id}`}
      className="flex items-center gap-3 rounded-2xl px-2.5 py-2.5 hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-white/5 dark:active:bg-white/8"
    >
      <span
        className="tile"
        style={{ backgroundColor: `${category?.color ?? '#94a3b8'}22` }}
        aria-hidden
      >
        {category?.icon ?? '🏷️'}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{expense.description}</span>
        <span className="block truncate text-sm text-slate-500 dark:text-slate-400">
          {[showDate, category?.name ?? 'Sem categoria', member?.display_name, paymentLabel(expense.payment_method)]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </span>
      <span className="text-right">
        <span className="block font-semibold tabular-nums">{formatMoney(expense.amount_cents)}</span>
        {pending && (
          <span className="inline-flex items-center gap-0.5 text-xs font-medium text-amber-700 dark:text-amber-400" title="Ainda não sincronizado">
            <IconClock width={12} height={12} /> não sincronizado
          </span>
        )}
      </span>
    </Link>
  );
}
