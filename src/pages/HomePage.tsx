import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { EmptyState } from '../components/EmptyState';
import { ExpenseRow } from '../components/ExpenseRow';
import { useFamily } from '../context/AuthContext';
import { useCategories, useExpenses, useMembers } from '../lib/hooks';
import { friendlyDay, monthName, periodRange, todayISO } from '../lib/dates';
import { formatMoney, formatPercent } from '../lib/format';
import { buildReport } from '../lib/report';

export default function HomePage() {
  const { familyId, profile } = useFamily();
  const expenses = useExpenses(familyId);
  const categories = useCategories(familyId, true);
  const members = useMembers(familyId);
  const today = todayISO();

  const report = useMemo(() => {
    if (!expenses) return null;
    return buildReport(
      expenses,
      { range: periodRange('este_mes', today), people: [], categories: [] },
      categories.map((c) => ({ id: c.id, name: c.name, color: c.color })),
      members.map((m) => ({ id: m.user_id, name: m.display_name })),
    );
  }, [expenses, categories, members, today]);

  const latest = expenses?.slice(0, 10) ?? [];
  const catById = (id: string) => categories.find((c) => c.id === id);
  const memberById = (id: string) => members.find((m) => m.user_id === id);

  return (
    <Layout title={`Olá, ${profile.display_name}`}>
      <section className="card bg-gradient-to-br from-emerald-600 to-emerald-700 text-white ring-0 dark:from-emerald-700 dark:to-emerald-900">
        <p className="text-sm opacity-90">Total de {monthName(today)}</p>
        <p className="mt-1 text-4xl font-bold tabular-nums">{formatMoney(report?.totalCents ?? 0)}</p>
        {report && report.previousTotalCents > 0 && (
          <p className="mt-1 text-sm opacity-90">
            Mês passado inteiro: {formatMoney(report.previousTotalCents)}
          </p>
        )}
        {report && report.byPerson.length > 1 && (
          <p className="mt-2 text-sm opacity-90">
            {report.byPerson.map((p) => `${p.name}: ${formatMoney(p.totalCents)}`).join(' · ')}
          </p>
        )}
      </section>

      {report && report.byCategory.length > 0 && (
        <section className="card mt-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Principais categorias</h2>
            <Link to="/relatorios" className="text-sm font-medium text-emerald-700 dark:text-emerald-400">Ver relatório</Link>
          </div>
          <ul className="mt-3 space-y-3">
            {report.byCategory.slice(0, 4).map((c) => (
              <li key={c.categoryId}>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{catById(c.categoryId)?.icon} {c.name}</span>
                  <span className="tabular-nums">
                    {formatMoney(c.totalCents)} <span className="text-slate-500">· {formatPercent(c.percent, 0)}</span>
                  </span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className="h-2 rounded-full" style={{ width: `${Math.max(2, c.percent)}%`, backgroundColor: c.color }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-4">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-semibold">Últimos gastos</h2>
          {latest.length > 0 && <Link to="/historico" className="text-sm font-medium text-emerald-700 dark:text-emerald-400">Ver todos</Link>}
        </div>
        {expenses === undefined ? (
          <p className="p-4 text-slate-500">Carregando…</p>
        ) : latest.length === 0 ? (
          <EmptyState
            icon="🧾"
            title="Nenhum gasto ainda"
            action={<Link to="/novo" className="btn-primary">Lançar primeiro gasto</Link>}
          >
            Toque no botão <strong>+</strong> para lançar um gasto. Leva menos de 10 segundos: valor, descrição e pronto.
          </EmptyState>
        ) : (
          <div className="card mt-2 p-1">
            {latest.map((e) => (
              <ExpenseRow key={e.id} expense={e} category={catById(e.category_id)} member={memberById(e.spent_by)} showDate={friendlyDay(e.spent_on, today)} />
            ))}
          </div>
        )}
      </section>
    </Layout>
  );
}
