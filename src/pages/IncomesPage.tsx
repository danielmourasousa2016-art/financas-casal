import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { EmptyState } from '../components/EmptyState';
import { IncomeRow } from '../components/IncomeRow';
import { useFamily } from '../context/AuthContext';
import { useIncomes, useMembers } from '../lib/hooks';
import { PERIOD_LABELS, friendlyDay, periodRange, todayISO, type PeriodKind } from '../lib/dates';
import { formatMoney } from '../lib/format';
import { filterIncomes, sumCents } from '../lib/report';

const PERIODS: PeriodKind[] = ['este_mes', 'mes_passado', 'este_ano', 'tudo'];

/** Lista de entradas (salário, renda extra etc.). */
export default function IncomesPage() {
  const { familyId } = useFamily();
  const incomes = useIncomes(familyId);
  const members = useMembers(familyId);
  const today = todayISO();
  const [period, setPeriod] = useState<PeriodKind>('este_mes');

  const visible = useMemo(
    () => (incomes ? filterIncomes(incomes, periodRange(period, today)) : []),
    [incomes, period, today],
  );

  return (
    <Layout
      title="Entradas"
      back
      actions={<Link to="/entrada/nova" className="btn-primary min-h-10 px-3 text-sm">+ Nova</Link>}
    >
      <div className="flex flex-wrap gap-2">
        {PERIODS.map((p) => (
          <button key={p} type="button" className={period === p ? 'chip-on' : 'chip-off'} onClick={() => setPeriod(p)}>
            {PERIOD_LABELS[p]}
          </button>
        ))}
      </div>

      <div className="mt-4 flex items-baseline justify-between px-1">
        <span className="text-sm text-slate-600 dark:text-slate-400">
          {visible.length} {visible.length === 1 ? 'entrada' : 'entradas'}
        </span>
        <span className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">{formatMoney(sumCents(visible))}</span>
      </div>

      {incomes === undefined ? (
        <p className="p-4 text-slate-500">Carregando…</p>
      ) : visible.length === 0 ? (
        <EmptyState icon="💼" title="Nenhuma entrada neste período" action={<Link to="/entrada/nova" className="btn-primary">Lançar entrada</Link>}>
          Registre o salário e outros dinheiros que entram para ver quanto sobra no fim do mês.
        </EmptyState>
      ) : (
        <div className="card mt-2 p-1">
          {visible.map((i) => (
            <IncomeRow key={i.id} income={i} member={members.find((m) => m.user_id === i.received_by)} showDate={friendlyDay(i.received_on, today)} />
          ))}
        </div>
      )}
    </Layout>
  );
}
