import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { EmptyState } from '../components/EmptyState';
import { ExpenseRow } from '../components/ExpenseRow';
import { Filters, type FilterValue } from '../components/Filters';
import { IconSearch } from '../components/Icons';
import { useFamily } from '../context/AuthContext';
import { useCategories, useExpenses, useMembers } from '../lib/hooks';
import { friendlyDay, periodRange, todayISO } from '../lib/dates';
import { formatMoney } from '../lib/format';
import { filterExpenses, sumCents } from '../lib/report';
import { normalizeText } from '../lib/categorize/normalize';
import type { Expense } from '../lib/types';

export default function HistoryPage() {
  const { familyId } = useFamily();
  const expenses = useExpenses(familyId);
  const categories = useCategories(familyId, true);
  const members = useMembers(familyId);
  const today = todayISO();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<FilterValue>({
    period: 'este_mes',
    custom: { start: today.slice(0, 8) + '01', end: today },
    person: '',
    category: '',
  });

  const visible = useMemo(() => {
    if (!expenses) return [];
    const range = periodRange(filters.period, today, filters.custom);
    let list = filterExpenses(expenses, range, filters.person ? [filters.person] : [], filters.category ? [filters.category] : []);
    const q = normalizeText(search);
    if (q) {
      list = list.filter((e) => {
        const cat = categories.find((c) => c.id === e.category_id)?.name ?? '';
        return normalizeText(`${e.description} ${cat}`).includes(q);
      });
    }
    return list;
  }, [expenses, filters, search, categories, today]);

  const groups = useMemo(() => {
    const map = new Map<string, Expense[]>();
    for (const e of visible) map.set(e.spent_on, [...(map.get(e.spent_on) ?? []), e]);
    return [...map.entries()];
  }, [visible]);

  const filtered = search || filters.person || filters.category || filters.period !== 'este_mes';

  return (
    <Layout title="Histórico">
      <div className="relative mb-3">
        <IconSearch className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" width={20} height={20} />
        <input className="input pl-10" type="search" placeholder="Buscar descrição ou categoria" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Buscar" />
      </div>
      <Filters
        value={filters}
        onChange={setFilters}
        members={members}
        categories={categories}
        periods={['este_mes', 'mes_passado', 'este_ano', 'tudo', 'personalizado']}
      />

      <div className="mt-4 flex items-baseline justify-between px-1">
        <span className="text-sm text-slate-600 dark:text-slate-400">
          {visible.length} {visible.length === 1 ? 'lançamento' : 'lançamentos'}
        </span>
        <span className="font-semibold tabular-nums">{formatMoney(sumCents(visible))}</span>
      </div>

      {expenses === undefined ? (
        <p className="p-4 text-slate-500">Carregando…</p>
      ) : visible.length === 0 ? (
        filtered ? (
          <EmptyState icon="🔍" title="Nada encontrado">
            Tente outro período, limpe a busca ou escolha "Todas" nos filtros.
          </EmptyState>
        ) : (
          <EmptyState icon="🧾" title="Nenhum gasto este mês" action={<Link to="/novo" className="btn-primary">Lançar gasto</Link>}>
            Os gastos que vocês lançarem aparecem aqui, separados por dia.
          </EmptyState>
        )
      ) : (
        <div className="mt-2 space-y-4">
          {groups.map(([day, list]) => (
            <section key={day}>
              <div className="flex justify-between px-2 text-sm font-semibold text-slate-500 dark:text-slate-400">
                <span>{friendlyDay(day, today)}</span>
                <span className="tabular-nums">{formatMoney(sumCents(list))}</span>
              </div>
              <div className="card mt-1 p-1">
                {list.map((e) => (
                  <ExpenseRow
                    key={e.id}
                    expense={e}
                    category={categories.find((c) => c.id === e.category_id)}
                    member={members.find((m) => m.user_id === e.spent_by)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </Layout>
  );
}
