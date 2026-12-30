import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { EmptyState } from '../components/EmptyState';
import { MonthForecast } from '../components/MonthForecast';
import { ExpenseRow } from '../components/ExpenseRow';
import { IncomeRow } from '../components/IncomeRow';
import { useFamily } from '../context/AuthContext';
import { dueLabel, openBills, openCents } from '../lib/bills';
import { useBills, useCategories, useExpenses, useIncomes, useMembers } from '../lib/hooks';
import { friendlyDay, monthName, periodRange, todayISO } from '../lib/dates';
import { useBankInbox } from '../lib/useBankInbox';
import { formatMoney, formatPercent } from '../lib/format';
import { buildReport, filterIncomes, sumCents } from '../lib/report';

export default function HomePage() {
  const { familyId, userId, profile } = useFamily();
  const expenses = useExpenses(familyId);
  const categories = useCategories(familyId, true);
  const members = useMembers(familyId);
  const incomes = useIncomes(familyId);
  const today = todayISO();
  const { items: bankItems } = useBankInbox(userId, expenses);
  const toReview = bankItems?.filter((t) => t.kind === 'gasto').length ?? 0;
  const monthIncomes = useMemo(
    () => (incomes ? filterIncomes(incomes, periodRange('este_mes', today)) : []),
    [incomes, today],
  );

  const report = useMemo(() => {
    if (!expenses) return null;
    return buildReport(
      expenses,
      { range: periodRange('este_mes', today), people: [], categories: [] },
      categories.map((c) => ({ id: c.id, name: c.name, color: c.color })),
      members.map((m) => ({ id: m.user_id, name: m.display_name })),
    );
  }, [expenses, categories, members, today]);

  const incomeCents = sumCents(monthIncomes);
  const expenseCents = report?.totalCents ?? 0;
  const balanceCents = incomeCents - expenseCents;

  const bills = useBills(familyId);
  const toPay = useMemo(() => (bills && expenses ? openBills(bills, expenses, today) : []), [bills, expenses, today]);

  const latest = expenses?.slice(0, 10) ?? [];
  const catById = (id: string) => categories.find((c) => c.id === id);
  const memberById = (id: string) => members.find((m) => m.user_id === id);

  return (
    <Layout title={`Olá, ${profile.display_name}`}>
      <section className="card bg-gradient-to-br from-emerald-600 to-emerald-700 text-white ring-0 dark:from-emerald-700 dark:to-emerald-900">
        <p className="text-sm opacity-90">Saldo de {monthName(today)}</p>
        <p className="mt-1 text-4xl font-bold tabular-nums">
          {balanceCents < 0 ? '- ' : ''}
          {formatMoney(Math.abs(balanceCents))}
        </p>
        <p className="mt-1 text-sm opacity-90">
          {incomeCents === 0
            ? 'Lance o salário e outras entradas para ver quanto sobra no mês.'
            : balanceCents >= 0
              ? 'É o que sobra depois dos gastos.'
              : 'Os gastos passaram das entradas deste mês.'}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Link to="/entradas" className="rounded-xl bg-white/15 p-2">
            <span className="block text-xs opacity-90">Entradas ⬆</span>
            <span className="block font-semibold tabular-nums">{formatMoney(incomeCents)}</span>
          </Link>
          <Link to="/historico" className="rounded-xl bg-white/15 p-2">
            <span className="block text-xs opacity-90">Gastos ⬇</span>
            <span className="block font-semibold tabular-nums">{formatMoney(expenseCents)}</span>
          </Link>
        </div>
        {report && report.previousTotalCents > 0 && (
          <p className="mt-2 text-sm opacity-90">
            Gastos do mês passado inteiro: {formatMoney(report.previousTotalCents)}
          </p>
        )}
        {report && report.byPerson.length > 1 && (
          <p className="mt-1 text-sm opacity-90">
            Gastos por pessoa: {report.byPerson.map((p) => `${p.name} ${formatMoney(p.totalCents)}`).join(' · ')}
          </p>
        )}
        <Link
          to="/entrada/nova"
          className="mt-3 flex min-h-11 w-full items-center justify-center rounded-xl bg-white font-semibold text-emerald-700 active:scale-[0.99] dark:bg-slate-100"
        >
          + Lançar entrada (salário, extra…)
        </Link>
      </section>

      {toReview > 0 && (
        <Link to="/banco" className="card mt-4 flex min-h-14 items-center justify-between">
          <span className="font-medium">🏦 {toReview === 1 ? '1 pagamento' : `${toReview} pagamentos`} do banco para conferir</span>
          <span className="text-slate-400">›</span>
        </Link>
      )}

      {toPay.length > 0 && (
        <section className="card mt-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Contas a pagar</h2>
            <Link to="/contas" className="text-sm font-medium text-emerald-700 dark:text-emerald-400">Ver contas</Link>
          </div>
          <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
            {toPay.slice(0, 3).map((i) => (
              <li key={i.bill.id + i.month} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{i.bill.description}</span>
                  <span className={i.status === 'atrasada' ? 'text-red-600 dark:text-red-400' : 'text-slate-500 dark:text-slate-400'}>
                    {dueLabel(i, today)}
                  </span>
                </span>
                <span className="font-semibold tabular-nums">{formatMoney(i.bill.amount_cents)}</span>
              </li>
            ))}
          </ul>
          {toPay.length > 3 && <p className="pb-2 text-sm text-slate-500">e mais {toPay.length - 3}</p>}
          <MonthForecast expenseCents={expenseCents} toPayCents={openCents(toPay)} incomeCents={incomeCents} />
        </section>
      )}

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

      {monthIncomes.length > 0 && (
        <section className="mt-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-semibold">Entradas do mês</h2>
            <Link to="/entradas" className="text-sm font-medium text-emerald-700 dark:text-emerald-400">Ver todas</Link>
          </div>
          <div className="card mt-2 p-1">
            {monthIncomes.slice(0, 3).map((i) => (
              <IncomeRow key={i.id} income={i} member={memberById(i.received_by)} showDate={friendlyDay(i.received_on, today)} />
            ))}
          </div>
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
