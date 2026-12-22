import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { IconClock } from '../components/Icons';
import { Layout } from '../components/Layout';
import { MonthForecast } from '../components/MonthForecast';
import { PayBillDialog } from '../components/PayBillDialog';
import { useToast } from '../components/Toast';
import { useFamily } from '../context/AuthContext';
import { addMonths, billsOfMonth, dueLabel, isOpen, monthOf, openBills, openCents, type BillItem } from '../lib/bills';
import { monthName, todayISO } from '../lib/dates';
import { formatMoney } from '../lib/format';
import { useBills, useCategories, useExpenses, useMembers } from '../lib/hooks';
import { sumCents } from '../lib/report';
import { deleteExpense, setBillSkipped } from '../lib/repo';
import type { Category, Profile } from '../lib/types';

/** Contas que se repetem todo mês: o que falta pagar, o que já foi pago e o total previsto. */
export default function BillsPage() {
  const { familyId, userId } = useFamily();
  const bills = useBills(familyId);
  const expenses = useExpenses(familyId);
  const categories = useCategories(familyId, true);
  const members = useMembers(familyId);
  const toast = useToast();
  const today = todayISO();
  const current = monthOf(today);
  const [month, setMonth] = useState(current);
  const [paying, setPaying] = useState<BillItem | null>(null);

  const { late, open, done, expenseCents } = useMemo(() => {
    const items = billsOfMonth(bills ?? [], expenses ?? [], month, today);
    return {
      // No mês atual, mostra também o que ficou sem pagar do mês passado.
      late: month === current ? openBills(bills ?? [], expenses ?? [], today).filter((i) => i.month !== current) : [],
      open: items.filter(isOpen),
      done: items.filter((i) => !isOpen(i)),
      expenseCents: sumCents((expenses ?? []).filter((e) => monthOf(e.spent_on) === month)),
    };
  }, [bills, expenses, month, current, today]);

  async function undo(item: BillItem) {
    if (item.expense) await deleteExpense(item.expense.id);
    else await setBillSkipped(item.bill.id, item.month, false);
    toast(`${item.bill.description} voltou para as contas a pagar.`, 'info');
  }

  const group = (title: string, items: BillItem[]) =>
    items.length > 0 && (
      <section className="mt-4">
        <h2 className="px-1 font-semibold">{title}</h2>
        <div className="card mt-2 divide-y divide-slate-100 p-0 dark:divide-slate-800">
          {items.map((i) => (
            <BillRow
              key={i.bill.id + i.month}
              item={i}
              today={today}
              category={categories.find((c) => c.id === i.bill.category_id)}
              member={members.length > 1 ? members.find((m) => m.user_id === (i.expense?.spent_by ?? i.bill.paid_by)) : undefined}
              onPay={() => setPaying(i)}
              onUndo={() => void undo(i)}
            />
          ))}
        </div>
      </section>
    );

  return (
    <Layout title="Contas" actions={<Link to="/conta/nova" className="btn-primary min-h-10 px-3 text-sm">+ Nova</Link>}>
      {bills === undefined || expenses === undefined ? (
        <p className="p-4 text-slate-500">Carregando…</p>
      ) : bills.length === 0 ? (
        <EmptyState icon="🗓️" title="Nenhuma conta recorrente" action={<Link to="/conta/nova" className="btn-primary">Cadastrar conta</Link>}>
          Cadastre aluguel, internet, escola e outras contas de todo mês. Elas entram no total previsto e, quando você pagar, viram gasto com um toque.
        </EmptyState>
      ) : (
        <>
          <div className="card">
            <div className="mb-3 flex items-center justify-between">
              <button type="button" className="btn-ghost min-h-10 px-3 text-xl" onClick={() => setMonth(addMonths(month, -1))} aria-label="Mês anterior">‹</button>
              <h2 className="font-semibold">{monthName(month)} de {month.slice(0, 4)}</h2>
              <button type="button" className="btn-ghost min-h-10 px-3 text-xl" onClick={() => setMonth(addMonths(month, 1))} aria-label="Próximo mês">›</button>
            </div>
            <MonthForecast expenseCents={expenseCents} toPayCents={openCents([...late, ...open])} />
          </div>

          {group('Ficaram do mês passado', late)}
          {group('A pagar', open)}
          {late.length + open.length === 0 && (
            <p className="mt-4 px-1 text-slate-600 dark:text-slate-400">
              {done.length > 0 ? '✅ Nenhuma conta em aberto neste mês.' : 'Nenhuma conta cadastrada para este mês.'}
            </p>
          )}
          {group('Resolvidas', done)}
        </>
      )}
      {paying && <PayBillDialog item={paying} members={members} userId={userId} onClose={() => setPaying(null)} />}
    </Layout>
  );
}

interface RowProps {
  item: BillItem;
  today: string;
  category?: Category;
  member?: Profile;
  onPay: () => void;
  onUndo: () => void;
}

function BillRow({ item, today, category, member, onPay, onUndo }: RowProps) {
  const { bill, status, expense } = item;
  const open = isOpen(item);
  return (
    <div className="flex items-center gap-2 px-3 py-2">
      <Link to={`/conta/${bill.id}`} className="flex min-w-0 flex-1 items-center gap-3 py-1" aria-label={`Editar ${bill.description}`}>
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl"
          style={{ backgroundColor: `${category?.color ?? '#94a3b8'}22` }}
          aria-hidden
        >
          {category?.icon ?? '🏷️'}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{bill.description}</span>
          <span className={`block font-semibold tabular-nums ${status === 'pulada' ? 'text-slate-400 line-through' : ''}`}>
            {formatMoney(expense?.amount_cents ?? bill.amount_cents)}
          </span>
          <span className={`block text-sm ${status === 'atrasada' ? 'font-medium text-red-600 dark:text-red-400' : 'text-slate-500 dark:text-slate-400'}`}>
            {[dueLabel(item, today), member?.display_name].filter(Boolean).join(' · ')}
          </span>
          {bill._pending === 1 && (
            <span className="inline-flex items-center gap-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
              <IconClock width={12} height={12} /> não sincronizado
            </span>
          )}
        </span>
      </Link>
      {open ? (
        <button type="button" className="btn-primary min-h-11 shrink-0 px-4 text-sm" onClick={onPay}>Paguei</button>
      ) : (
        <button type="button" className="btn-ghost min-h-11 shrink-0 px-3 text-sm" onClick={onUndo}>Desfazer</button>
      )}
    </div>
  );
}
