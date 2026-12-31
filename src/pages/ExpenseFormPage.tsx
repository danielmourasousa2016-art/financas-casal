import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Layout } from '../components/Layout';
import { CategoryIcon } from '../components/CategoryIcon';
import { MoneyInput } from '../components/MoneyInput';
import { DateField } from '../components/DateField';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { IconTrash } from '../components/Icons';
import { useFamily } from '../context/AuthContext';
import { db } from '../lib/db';
import { useCategories, useMembers, useRules } from '../lib/hooks';
import { bankCategory, bankPayment, setBankStatus, type BankTransaction } from '../lib/bank';
import { suggestCategory } from '../lib/categorize/categorizer';
import { createExpense, deleteExpense, learnCategory, updateExpense } from '../lib/repo';
import { todayISO } from '../lib/dates';
import { formatMoney } from '../lib/format';
import { PAYMENT_METHODS, type CategorySource, type PaymentMethod } from '../lib/types';

export default function ExpenseFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();
  // Volta para a tela anterior; se o app foi aberto direto nesta tela, vai para o Início.
  const goBack = () => (location.key === 'default' ? navigate('/', { replace: true }) : navigate(-1));
  const toast = useToast();
  const { familyId, userId } = useFamily();
  const categories = useCategories(familyId);
  const allCategories = useCategories(familyId, true);
  const rules = useRules(familyId);
  const members = useMembers(familyId);
  const existing = useLiveQuery(async () => (id ? (await db.expenses.get(id)) ?? null : null), [id]);

  /** Pagamento que veio do banco: preenche valor, data e forma de pagamento. */
  const bank = editing ? undefined : (location.state as { bank?: BankTransaction } | null)?.bank;

  const [cents, setCents] = useState(bank?.amount_cents ?? 0);
  const [description, setDescription] = useState(bank?.counterparty ?? '');
  const [spentOn, setSpentOn] = useState(bank?.occurred_on ?? todayISO());
  const [spentBy, setSpentBy] = useState(userId);
  const [payment, setPayment] = useState<PaymentMethod | null>(bank ? bankPayment(bank) : null);
  /** Categoria escolhida com um toque (null = usar a sugestão automática). */
  const [chosenCategory, setChosenCategory] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const loaded = useRef(false);
  const descRef = useRef<HTMLInputElement>(null);

  // Preenche o formulário ao editar.
  useEffect(() => {
    if (!editing || loaded.current || existing === undefined) return;
    if (existing === null || existing.deleted_at) {
      toast('Este gasto não existe mais.', 'erro');
      navigate('/historico', { replace: true });
      return;
    }
    loaded.current = true;
    setCents(existing.amount_cents);
    setDescription(existing.description);
    setSpentOn(existing.spent_on);
    setSpentBy(existing.spent_by);
    setPayment(existing.payment_method);
    setChosenCategory(existing.category_id);
  }, [editing, existing, navigate, toast]);

  const suggestion = useMemo(() => {
    const own = description.trim() ? suggestCategory(description, { categories: allCategories, rules }) : null;
    if (own && !own.needsUserChoice) return own;
    // Sem correspondência pela descrição: usa a categoria que o banco informou, se houver.
    const hint = bank && bankCategory(bank, allCategories);
    return hint ? { categoryId: hint.id, source: 'dicionario' as const, confidence: 0.5, needsUserChoice: false } : own;
  }, [description, allCategories, rules, bank]);
  const categoryId = chosenCategory ?? suggestion?.categoryId ?? null;
  const category = allCategories.find((c) => c.id === categoryId);
  const mustChoose = !chosenCategory && suggestion?.needsUserChoice === true;

  // Quando não reconhecer a descrição, mostra a lista para escolher
  // (espera a pessoa parar de digitar para não piscar a cada letra).
  const [typingDone, setTypingDone] = useState(true);
  useEffect(() => {
    setTypingDone(false);
    const t = setTimeout(() => setTypingDone(true), 700);
    return () => clearTimeout(t);
  }, [description]);
  const askToChoose = mustChoose && typingDone && description.trim().length >= 3;
  const showPicker = pickerOpen || askToChoose;

  async function save(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (cents <= 0) return setError('Digite o valor do gasto.');
    if (!description.trim()) {
      descRef.current?.focus();
      return setError('Digite uma descrição, por exemplo "pizza sexta à noite".');
    }
    if (!categoryId || mustChoose) {
      setPickerOpen(true);
      return setError('Não reconhecemos esta descrição. Escolha uma categoria abaixo (vamos lembrar da próxima vez).');
    }
    setSaving(true);
    try {
      // Foi uma correção? (escolheu algo diferente do sugerido, ou mudou a categoria ao editar)
      const corrected = editing
        ? Boolean(existing && categoryId !== existing.category_id)
        : chosenCategory !== null && chosenCategory !== suggestion?.categoryId;
      const wasSuggested = !chosenCategory || chosenCategory === suggestion?.categoryId;
      const source: CategorySource = wasSuggested && suggestion ? suggestion.source : 'manual';
      const input = {
        amount_cents: cents,
        description: description.trim(),
        spent_on: spentOn,
        spent_by: spentBy,
        category_id: categoryId,
        payment_method: payment,
        category_source: source,
      };
      if (editing && id) await updateExpense(id, input);
      else await createExpense(familyId, userId, input, bank?.id);
      // Se falhar, a lista do banco ainda esconde o item, porque o gasto tem o mesmo ID.
      if (bank) await setBankStatus(bank.id, 'lancado').catch(() => undefined);
      if (corrected || suggestion?.needsUserChoice) await learnCategory(familyId, description, categoryId);
      toast(editing ? 'Gasto atualizado.' : `Gasto de ${formatMoney(cents)} salvo.`);
      goBack();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar. Tente de novo.');
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!id) return;
    await deleteExpense(id);
    setConfirmDelete(false);
    toast('Gasto excluído.');
    goBack();
  }

  return (
    <Layout title={editing ? 'Editar gasto' : 'Novo gasto'} back hideNav>
      <form onSubmit={save} className="space-y-5 pb-24" noValidate>
        <div className="card py-7">
          <MoneyInput cents={cents} onChange={setCents} autoFocus={!editing && !bank} />
        </div>

        <div>
          <label className="label" htmlFor="desc">Descrição</label>
          <input
            id="desc"
            ref={descRef}
            className="input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder='Ex.: "pizza sexta à noite"'
            maxLength={140}
            enterKeyHint="done"
            autoComplete="off"
            autoCapitalize="sentences"
          />
        </div>

        <div>
          <span className="label">Categoria</span>
          <div className="flex items-center gap-2">
            {category ? (
              <span className="chip-on min-h-11 text-base" aria-live="polite">
                <CategoryIcon category={category} plain /> {category.name}
              </span>
            ) : (
              <span className="text-slate-500">Digite a descrição para sugerir</span>
            )}
            {category && !chosenCategory && suggestion && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {suggestion.source === 'regra_aprendida' ? 'lembrada' : suggestion.source === 'dicionario' ? 'sugerida' : 'escolha uma'}
              </span>
            )}
            {!askToChoose && (
              <button type="button" className="btn-ghost ml-auto min-h-11 text-emerald-700 dark:text-emerald-400" onClick={() => setPickerOpen((v) => !v)}>
                {pickerOpen ? 'Fechar' : 'Trocar'}
              </button>
            )}
          </div>
          {askToChoose && (
            <p className="mt-2 text-sm text-amber-700 dark:text-amber-400">
              Não reconhecemos "{description.trim()}". Toque na categoria certa e vamos lembrar da próxima vez.
            </p>
          )}
          {showPicker && (
            <div className="mt-3 grid grid-cols-3 gap-2">
              {categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setChosenCategory(c.id);
                    setPickerOpen(false);
                    setError(null);
                  }}
                  className={`flex min-h-18 flex-col items-center justify-center gap-1.5 rounded-2xl border p-1 text-center text-xs font-medium ${
                    c.id === categoryId
                      ? 'border-emerald-600 bg-emerald-50 dark:border-emerald-400 dark:bg-emerald-950'
                      : 'border-slate-200 bg-white dark:border-white/10 dark:bg-[#141c1a]'
                  }`}
                >
                  <CategoryIcon category={c} size={26} />
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <span className="label">Data</span>
          <DateField value={spentOn} onChange={setSpentOn} />
        </div>

        {members.length > 1 && (
          <div>
            <span className="label">Quem gastou</span>
            <div className="flex flex-wrap gap-2">
              {members.map((m) => (
                <button key={m.user_id} type="button" className={spentBy === m.user_id ? 'chip-on' : 'chip-off'} onClick={() => setSpentBy(m.user_id)}>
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
            <IconTrash /> Excluir gasto
          </button>
        )}

        <div className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#f4f6f5] from-70% to-transparent px-4 pt-6 pb-safe dark:from-[#0b1110]">
          <div className="mx-auto max-w-xl pb-4">
            <button type="submit" className="btn-primary w-full text-lg" disabled={saving}>
              {saving ? 'Salvando…' : editing ? 'Salvar alterações' : 'Salvar gasto'}
            </button>
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={confirmDelete}
        title="Excluir este gasto?"
        message={`"${description}" de ${formatMoney(cents)} será removido para vocês dois. Isso não pode ser desfeito.`}
        confirmLabel="Excluir"
        danger
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
      />
    </Layout>
  );
}
