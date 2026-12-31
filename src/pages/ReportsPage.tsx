import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { CategoryIcon } from '../components/CategoryIcon';
import { EmptyState } from '../components/EmptyState';
import { Filters, type FilterValue } from '../components/Filters';
import { IconShare } from '../components/Icons';
import { useToast } from '../components/Toast';
import { useFamily } from '../context/AuthContext';
import { useCategories, useExpenses, useFamilyRow, useIncomes, useMembers } from '../lib/hooks';
import { PERIOD_LABELS, periodRange, todayISO } from '../lib/dates';
import { formatDate, formatMoney, formatPercent } from '../lib/format';
import { buildReport, type Report } from '../lib/report';
import { paymentLabel } from '../lib/types';

const CategoryChart = lazy(() => import('../components/CategoryChart'));

export default function ReportsPage() {
  const { familyId } = useFamily();
  const expenses = useExpenses(familyId);
  const incomes = useIncomes(familyId);
  const categories = useCategories(familyId, true);
  const members = useMembers(familyId);
  const family = useFamilyRow(familyId);
  const toast = useToast();
  const today = todayISO();
  const [filters, setFilters] = useState<FilterValue>({
    period: 'este_mes',
    custom: { start: today.slice(0, 8) + '01', end: today },
    person: '',
    category: '',
  });
  const [report, setReport] = useState<Report | null>(null);
  const [exporting, setExporting] = useState(false);

  const catRefs = categories.map((c) => ({ id: c.id, name: c.name, color: c.color }));
  const peopleRefs = members.map((m) => ({ id: m.user_id, name: m.display_name }));

  function generate() {
    if (!expenses) return;
    setReport(
      buildReport(
        expenses,
        {
          range: periodRange(filters.period, today, filters.custom),
          people: filters.person ? [filters.person] : [],
          categories: filters.category ? [filters.category] : [],
        },
        catRefs,
        peopleRefs,
        incomes ?? [],
      ),
    );
  }

  const fileBase = report ? `relatorio-${report.filters.range.start}-a-${report.filters.range.end}` : 'relatorio';

  async function exportPdf(share: boolean) {
    if (!report) return;
    setExporting(true);
    try {
      const { reportToPdf, shareOrDownload } = await import('../lib/export');
      const blob = reportToPdf(report, catRefs, peopleRefs, PERIOD_LABELS[filters.period], family?.name ?? 'Família');
      const r = await shareOrDownload(blob, `${fileBase}.pdf`, share);
      if (r === 'baixado') toast('PDF salvo em Downloads.');
    } catch {
      toast('Não foi possível gerar o PDF. Tente de novo.', 'erro');
    } finally {
      setExporting(false);
    }
  }

  async function exportCsv(share: boolean) {
    if (!report) return;
    const { reportToCsv, shareOrDownload } = await import('../lib/export');
    const blob = new Blob([reportToCsv(report, catRefs, peopleRefs)], { type: 'text/csv;charset=utf-8' });
    const r = await shareOrDownload(blob, `${fileBase}.csv`, share);
    if (r === 'baixado') toast('CSV salvo em Downloads.');
  }

  const catById = (id: string) => categories.find((c) => c.id === id);
  const hasIncome = (report?.incomeCents ?? 0) > 0;

  return (
    <Layout title="Relatórios">
      <div className="card">
        <Filters value={filters} onChange={(v) => { setFilters(v); setReport(null); }} members={members} categories={categories} />
        <button className="btn-primary mt-4 w-full" onClick={generate} disabled={!expenses}>
          Gerar relatório
        </button>
      </div>

      {!report && (
        <EmptyState icon="📊" title="Escolha o período e toque em Gerar relatório">
          Você verá o total, a comparação com o período anterior, os gastos por categoria e por pessoa, e poderá exportar em PDF ou CSV.
        </EmptyState>
      )}

      {report && report.count === 0 && hasIncome && report.balanceCents !== null && (
        <div className="mt-4 space-y-4">
          <BalanceCard incomeCents={report.incomeCents ?? 0} expenseCents={0} balanceCents={report.balanceCents} />
        </div>
      )}

      {report && report.count === 0 && (
        <EmptyState icon="🗓️" title="Nenhum gasto neste período" action={<Link to="/novo" className="btn-primary">Lançar gasto</Link>}>
          Escolha outro período ou remova os filtros de pessoa e categoria.
        </EmptyState>
      )}

      {report && report.count > 0 && (
        <div className="mt-4 space-y-4">
          <section className="card">
            <p className="text-sm text-slate-500">
              {PERIOD_LABELS[filters.period]} · {formatDate(report.filters.range.start)} a {formatDate(report.filters.range.end)}
            </p>
            <p className="mt-1 text-3xl font-bold tabular-nums">{formatMoney(report.totalCents)}</p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {report.diffPercent === null ? (
                'Sem gastos no período anterior para comparar.'
              ) : (
                <>
                  <span className={report.diffCents > 0 ? 'font-semibold text-red-600 dark:text-red-400' : 'font-semibold text-emerald-700 dark:text-emerald-400'}>
                    {report.diffCents > 0 ? '▲ ' : report.diffCents < 0 ? '▼ ' : ''}
                    {formatMoney(Math.abs(report.diffCents))} ({formatPercent(Math.abs(report.diffPercent))})
                  </span>{' '}
                  em relação a {formatDate(report.previousRange.start)} a {formatDate(report.previousRange.end)} ({formatMoney(report.previousTotalCents)})
                </>
              )}
            </p>
          </section>

          {report.balanceCents !== null && (
            <BalanceCard incomeCents={report.incomeCents ?? 0} expenseCents={report.totalCents} balanceCents={report.balanceCents} />
          )}

          <section className="card">
            <h2 className="font-semibold">Resumo</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-700 dark:text-slate-300">
              {report.summary.map((s) => <li key={s}>{s}</li>)}
            </ul>
          </section>

          <section className="card">
            <h2 className="font-semibold">Por categoria</h2>
            <Suspense fallback={<div className="h-60" />}>
              <CategoryChart data={report.byCategory} totalCents={report.totalCents} />
            </Suspense>
            <table className="mt-3 w-full text-sm">
              <thead className="text-left text-slate-500">
                <tr><th className="py-1 font-medium">Categoria</th><th className="py-1 text-right font-medium">Valor</th><th className="py-1 text-right font-medium">%</th></tr>
              </thead>
              <tbody>
                {report.byCategory.map((c) => (
                  <tr key={c.categoryId} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="py-2">
                      <span className="mr-2 inline-block h-3 w-3 rounded-full align-middle" style={{ backgroundColor: c.color }} />
                      <span className="mr-1.5 inline-block align-middle"><CategoryIcon category={catById(c.categoryId)} /></span>
                      {c.name}
                    </td>
                    <td className="py-2 text-right tabular-nums whitespace-nowrap pl-2">{formatMoney(c.totalCents)}</td>
                    <td className="py-2 text-right tabular-nums whitespace-nowrap pl-2">{formatPercent(c.percent)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 font-semibold dark:border-slate-700">
                  <td className="py-2">Total</td>
                  <td className="py-2 text-right tabular-nums whitespace-nowrap pl-2">{formatMoney(report.totalCents)}</td>
                  <td className="py-2 text-right">100%</td>
                </tr>
              </tfoot>
            </table>
          </section>

          <section className="card">
            <h2 className="font-semibold">Por pessoa</h2>
            <ul className="mt-2 space-y-2">
              {report.byPerson.map((p) => (
                <li key={p.userId} className="flex justify-between">
                  <span>{p.name} <span className="text-sm text-slate-500">({p.count})</span></span>
                  <span className="tabular-nums">{formatMoney(p.totalCents)} <span className="text-sm text-slate-500">· {formatPercent(p.percent, 0)}</span></span>
                </li>
              ))}
            </ul>
          </section>

          <section className="card">
            <h2 className="font-semibold">5 maiores gastos</h2>
            <ol className="mt-2 space-y-2">
              {report.top5.map((e, i) => (
                <li key={e.id} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate">{i + 1}. {e.description} <span className="text-sm text-slate-500">· {formatDate(e.spent_on)}</span></span>
                  <span className="shrink-0 font-semibold tabular-nums">{formatMoney(e.amount_cents)}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="card">
            <h2 className="font-semibold">Exportar</h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button className="btn-primary" onClick={() => void exportPdf(true)} disabled={exporting}><IconShare width={20} /> PDF</button>
              <button className="btn-secondary" onClick={() => void exportCsv(true)}><IconShare width={20} /> CSV</button>
              <button className="btn-ghost text-sm" onClick={() => void exportPdf(false)} disabled={exporting}>Baixar PDF</button>
              <button className="btn-ghost text-sm" onClick={() => void exportCsv(false)}>Baixar CSV</button>
            </div>
          </section>

          <section className="card p-2">
            <h2 className="px-2 pt-2 font-semibold">Todos os lançamentos ({report.count})</h2>
            <ul className="mt-1 divide-y divide-slate-100 dark:divide-white/5">
              {report.expenses.map((e) => (
                <li key={e.id}>
                  <Link to={`/gasto/${e.id}`} className="flex justify-between gap-3 px-2 py-2.5 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{e.description}</span>
                      <span className="block truncate text-slate-500">
                        {[formatDate(e.spent_on), catById(e.category_id)?.name, members.find((m) => m.user_id === e.spent_by)?.display_name, paymentLabel(e.payment_method)]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums">{formatMoney(e.amount_cents)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </Layout>
  );
}

function BalanceCard({ incomeCents, expenseCents, balanceCents }: { incomeCents: number; expenseCents: number; balanceCents: number }) {
  return (
    <section className="card">
      <h2 className="font-semibold">Entradas e saldo</h2>
      <dl className="mt-2 space-y-1">
        <div className="flex justify-between">
          <dt>Entradas</dt>
          <dd className="tabular-nums text-emerald-700 dark:text-emerald-400">+ {formatMoney(incomeCents)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>Gastos</dt>
          <dd className="tabular-nums text-red-600 dark:text-red-400">- {formatMoney(expenseCents)}</dd>
        </div>
        <div className="flex justify-between border-t border-slate-200 pt-1 font-semibold dark:border-slate-700">
          <dt>Saldo</dt>
          <dd className={`tabular-nums ${balanceCents < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
            {balanceCents < 0 ? '- ' : ''}
            {formatMoney(Math.abs(balanceCents))}
          </dd>
        </div>
      </dl>
      {incomeCents === 0 && (
        <p className="mt-2 text-sm text-slate-500">
          Nenhuma entrada neste período. <Link to="/entrada/nova" className="font-medium text-emerald-700 dark:text-emerald-400">Lançar entrada</Link>
        </p>
      )}
    </section>
  );
}
