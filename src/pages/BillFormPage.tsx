import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { IconTrash } from '../components/Icons';
import { Layout } from '../components/Layout';
import { CategoryIcon } from '../components/CategoryIcon';
import { MoneyInput } from '../components/MoneyInput';
import { useToast } from '../components/Toast';
import { useFamily } from '../context/AuthContext';
import { addMonths, monthOf } from '../lib/bills';
import { suggestCategory } from '../lib/categorize/categorizer';
import { monthName, todayISO } from '../lib/dates';
import { db } from '../lib/db';
import { useCategories, useMembers, useRules } from '../lib/hooks';
import { createBill, deleteBill, updateBill } from '../lib/repo';
import { PAYMENT_METHODS, type PaymentMethod } from '../lib/types';

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

export default function BillFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();
  const goBack = () => (location.key === 'default' ? navigate('/contas', { replace: true }) : navigate(-1));
  const toast = useToast();
  const { familyId, userId } = useFamily();
  const allCategories = useCategories(familyId, true);
  const rules = useRules(familyId);
  const members = useMembers(familyId);
  const existing = useLiveQuery(async () => (id ? (await db.bills.get(id)) ?? null : null), [id]);
  const thisMonth = monthOf(todayISO());
  const nextMonth = addMonths(thisMonth, 1);

  const [cents, setCents] = useState(0);
  const [description, setDescription] = useState('');
  const [dueDay, setDueDay] = useState(0);
  const [startMonth, setStartMonth] = useState(thisMonth);
  const [chosenCategory, setChosenCategory] = useState<string | null>(null);
  const [payment, setPayment] = useState<PaymentMethod | null>(null);
  const [paidBy, setPaidBy] = useState(userId);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    if (!editing || loaded.current || existing === undefined) return;
    if (existing === null || existing.deleted_at) {
      toast('Esta conta não existe mais.', 'erro');
      navigate('/contas', { replace: true });
      return;
    }
    loaded.current = true;
    setCents(existing.amount_cents);
    setDescription(existing.description);
    setDueDay(existing.due_day);
    setStartMonth(existing.start_month);
    setChosenCategory(existing.category_id);
    setPayment(existing.payment_method);
    setPaidBy(existing.paid_by);
  }, [editing, existing, navigate, toast]);

  const suggestion = useMemo(
    () => (description.trim() ? suggestCategory(description, { categories: allCategories, rules }) : null),
    [description, allCategories, rules],
  );
  const categoryId = chosenCategory ?? (suggestion && !suggestion.needsUserChoice ? suggestion.categoryId : null);
  // Uma categoria arquivada continua visível se a conta já a usa.
  const options = allCategories.filter((c) => !c.archived_at || c.id === categoryId);

  async function save(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (cents <= 0) return setError('Digite o valor da conta. Se ele varia, coloque um valor aproximado.');
    if (!description.trim()) return setError('Digite o nome da conta, por exemplo "Internet".');
    if (!dueDay) return setError('Escolha o dia do vencimento.');
    if (!categoryId) return setError('Escolha uma categoria.');
    setSaving(true);
    try {
      const input = {
        amount_cents: cents,
        description,
        due_day: dueDay,
        start_month: startMonth,
        category_id: categoryId,
        payment_method: payment,
        paid_by: paidBy,
      };
      if (id) await updateBill(id, input);
      else await createBill(familyId, userId, input);
      toast(editing ? 'Conta atualizada.' : `Conta "${description.trim()}" cadastrada.`);
      goBack();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar. Tente de novo.');
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!id) return;
    await deleteBill(id);
    setConfirmDelete(false);
    toast('Conta excluída.');
    goBack();
  }

  return (
    <Layout title={editing ? 'Editar conta' : 'Nova conta'} back hideNav>
      <form onSubmit={save} className="space-y-5 pb-24" noValidate>
        <div className="card">
          <p className="text-center text-sm text-slate-500 dark:text-slate-400">Valor por mês (se varia, coloque aproximado)</p>
          <MoneyInput cents={cents} onChange={setCents} autoFocus={!editing} />
        </div>

        <div>
          <label className="label" htmlFor="desc">Nome da conta</label>
          <input
            id="desc"
            className="input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder='Ex.: "Aluguel", "Internet"'
            maxLength={140}
            enterKeyHint="done"
            autoComplete="off"
            autoCapitalize="sentences"
          />
        </div>

        <div>
          <label className="label" htmlFor="dia">Vence todo mês no dia</label>
          <select id="dia" className="input" value={dueDay} onChange={(e) => setDueDay(Number(e.target.value))}>
            <option value={0} disabled>Escolha o dia</option>
            {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          {dueDay > 28 && <p className="mt-1 text-sm text-slate-500">Nos meses mais curtos, vale o último dia do mês.</p>}
        </div>

        {!editing && (
          <div>
            <span className="label">Começa em</span>
            <div className="flex flex-wrap gap-2">
              {[thisMonth, nextMonth].map((m) => (
                <button key={m} type="button" className={startMonth === m ? 'chip-on' : 'chip-off'} onClick={() => setStartMonth(m)}>
                  {monthName(m)}
                </button>
              ))}
            </div>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Se você já lançou a conta de {monthName(thisMonth)} nos gastos, escolha {monthName(nextMonth)} para não somar duas vezes.
            </p>
          </div>
        )}

        <div>
          <span className="label">Categoria</span>
          <div className="flex flex-wrap gap-2">
            {options.map((c) => (
              <button key={c.id} type="button" className={c.id === categoryId ? 'chip-on' : 'chip-off'} onClick={() => setChosenCategory(c.id)}>
                <CategoryIcon category={c} plain={c.id === categoryId} /> {c.name}
              </button>
            ))}
          </div>
        </div>

        {members.length > 1 && (
          <div>
            <span className="label">Quem costuma pagar</span>
            <div className="flex flex-wrap gap-2">
              {members.map((m) => (
                <button key={m.user_id} type="button" className={paidBy === m.user_id ? 'chip-on' : 'chip-off'} onClick={() => setPaidBy(m.user_id)}>
                  {m.display_name}{m.user_id === userId ? ' (eu)' : ''}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <span className="label">Forma de pagamento (opcional)</span>
          <div className="flex flex-wrap gap-2">
            {PAYMENT_METHODS.map((p) => (
              <button key={p.value} type="button" className={payment === p.value ? 'chip-on' : 'chip-off'} onClick={() => setPayment(payment === p.value ? null : p.value)}>
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {error && <div className="error-box" role="alert">{error}</div>}

        {editing && (
          <button type="button" className="btn-ghost w-full text-red-600 dark:text-red-400" onClick={() => setConfirmDelete(true)}>
            <IconTrash /> Excluir conta
          </button>
        )}

        <div className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#f4f6f5] from-70% to-transparent px-4 pt-6 pb-safe dark:from-[#0b1110]">
          <div className="mx-auto max-w-xl pb-4">
            <button type="submit" className="btn-primary w-full text-lg" disabled={saving}>
              {saving ? 'Salvando…' : editing ? 'Salvar alterações' : 'Salvar conta'}
            </button>
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={confirmDelete}
        title="Excluir esta conta?"
        message={`"${description}" sai da lista para vocês dois. Os pagamentos já lançados continuam nos gastos.`}
        confirmLabel="Excluir"
        danger
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
      />
    </Layout>
  );
}
