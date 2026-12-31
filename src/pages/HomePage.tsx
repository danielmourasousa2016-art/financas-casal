import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { CategoryIcon } from '../components/CategoryIcon';
import { EmptyState } from '../components/EmptyState';
import { IconArrowDown, IconArrowUp, IconBank, IconPlus } from '../components/Icons';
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

const PERSON_COLORS = ['bg-emerald-600 dark:bg-emerald-400', 'bg-amber-500 dark:bg-amber-400', 'bg-sky-600 dark:bg-sky-400'];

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
      <section className="hero rounded-[1.75rem] p-5 text-white shadow-xl shadow-emerald-950/20 dark:shadow-none">
        <p className="text-sm text-emerald-50/85">Saldo de {monthName(today)}</p>
        <p className="mt-1 text-[2.6rem] leading-tight font-bold tracking-tight tabular-nums">
          {balanceCents < 0 ? '- ' : ''}
          {formatMoney(Math.abs(balanceCents))}
        </p>
        <p className="text-sm text-emerald-50/85">
          {incomeCents === 0
            ? 'Lance o salário e outras entradas para ver quanto sobra no mês.'
            : balanceCents >= 0
              ? 'É o que sobra depois dos gastos.'
              : 'Os gastos passaram das entradas deste mês.'}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Link to="/entradas" className="rounded-2xl bg-white/12 p-3 active:bg-white/20">
            <span className="flex items-center gap-1 text-xs text-emerald-50/85"><IconArrowUp width={14} height={14} /> Entradas</span>
            <span className="mt-0.5 block font-semibold tabular-nums">{formatMoney(incomeCents)}</span>
          </Link>
          <Link to="/historico" className="rounded-2xl bg-white/12 p-3 active:bg-white/20">
            <span className="flex items-center gap-1 text-xs text-emerald-50/85"><IconArrowDown width={14} height={14} /> Gastos</span>
            <span className="mt-0.5 block font-semibold tabular-nums">{formatMoney(expenseCents)}</span>
          </Link>
        </div>
      </section>

      <nav className="mt-4 grid grid-cols-3 gap-2" aria-label="Atalhos">
        <Shortcut to="/novo" icon={<IconPlus />} label="Gasto" />
        <Shortcut to="/entrada/nova" icon={<IconArrowUp />} label="Entrada" />
        <Shortcut to="/banco" icon={<IconBank />} label="Banco" badge={toReview} />
      </nav>

      {report && (report.byPerson.length > 1 || report.previousTotalCents > 0) && (
        <section className="card mt-4">
          <h2 className="font-semibold">Gastos do mês</h2>
          {report.byPerson.length > 1 && (
            <>
              <div className="mt-3 flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
                {report.byPerson.map((p, i) => (
                  <span key={p.userId} className={PERSON_COLORS[i % PERSON_COLORS.length]} style={{ width: `${p.percent}%` }} />
                ))}
              </div>
              <ul className="mt-3 space-y-1.5 text-sm">
                {report.byPerson.map((p, i) => (
                  <li key={p.userId} className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${PERSON_COLORS[i % PERSON_COLORS.length]}`} aria-hidden />
                    <span className="flex-1">{p.name}</span>
                    <span className="font-semibold tabular-nums">{formatMoney(p.totalCents)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {report.previousTotalCents > 0 && (
            <p className="mt-3 flex justify-between text-sm text-slate-500 dark:text-slate-400">
              <span>Mês passado inteiro</span>
              <span className="tabular-nums">{formatMoney(report.previousTotalCents)}</span>
            </p>
          )}
        </section>
      )}

      {toPay.length > 0 && (
        <section className="card mt-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Contas a pagar</h2>
            <Link to="/contas" className="section-link">Ver contas</Link>
          </div>
          <ul className="mt-2 divide-y divide-slate-100 dark:divide-white/5">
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
            <Link to="/relatorios" className="section-link">Ver relatório</Link>
          </div>
          <ul className="mt-3 space-y-3">
            {report.byCategory.slice(0, 4).map((c) => (
              <li key={c.categoryId}>
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-medium"><CategoryIcon category={catById(c.categoryId)} /> {c.name}</span>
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
            <Link to="/entradas" className="section-link">Ver todas</Link>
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
          {latest.length > 0 && <Link to="/historico" className="section-link">Ver todos</Link>}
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

function Shortcut({ to, icon, label, badge = 0 }: { to: string; icon: ReactNode; label: string; badge?: number }) {
  return (
    <Link to={to} className="card relative flex flex-col items-center gap-1.5 p-3 text-sm font-medium active:scale-[0.98]">
      <span className="tile bg-emerald-50 text-emerald-700 dark:bg-emerald-400/12 dark:text-emerald-300">{icon}</span>
      {label}
      {badge > 0 && (
        <span className="absolute top-2 right-3 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-xs font-bold text-white" aria-label={`${badge} para conferir`}>
          {badge}
        </span>
      )}
    </Link>
  );
}
