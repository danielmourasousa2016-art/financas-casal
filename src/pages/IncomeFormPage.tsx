import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Layout } from '../components/Layout';
import { Glyph } from '../components/CategoryIcon';
import { MoneyInput } from '../components/MoneyInput';
import { DateField } from '../components/DateField';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { IconTrash } from '../components/Icons';
import { useFamily } from '../context/AuthContext';
import { db } from '../lib/db';
import { useMembers } from '../lib/hooks';
import { createIncome, deleteIncome, updateIncome } from '../lib/repo';
import { todayISO } from '../lib/dates';
import { formatMoney } from '../lib/format';
import { INCOME_KINDS, incomeKind, type IncomeKind } from '../lib/types';

export default function IncomeFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();
  const goBack = () => (location.key === 'default' ? navigate('/', { replace: true }) : navigate(-1));
  const toast = useToast();
  const { familyId, userId } = useFamily();
  const members = useMembers(familyId);
  const existing = useLiveQuery(async () => (id ? (await db.incomes.get(id)) ?? null : null), [id]);

  const [cents, setCents] = useState(0);
  const [kind, setKind] = useState<IncomeKind>('salario');
  const [description, setDescription] = useState('');
  const [receivedOn, setReceivedOn] = useState(todayISO());
  const [receivedBy, setReceivedBy] = useState(userId);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    if (!editing || loaded.current || existing === undefined) return;
    if (existing === null || existing.deleted_at) {
      toast('Esta entrada não existe mais.', 'erro');
      navigate('/entradas', { replace: true });
      return;
    }
    loaded.current = true;
    setCents(existing.amount_cents);
    setKind(existing.kind);
    setDescription(existing.description);
    setReceivedOn(existing.received_on);
    setReceivedBy(existing.received_by);
  }, [editing, existing, navigate, toast]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (cents <= 0) return setError('Digite o valor que entrou.');
    setSaving(true);
    try {
      const input = {
        amount_cents: cents,
        // Sem descrição, usa o nome do tipo (ex.: "Salário").
        description: description.trim() || incomeKind(kind).label,
        received_on: receivedOn,
        received_by: receivedBy,
        kind,
      };
      if (editing && id) await updateIncome(id, input);
      else await createIncome(familyId, userId, input);
      toast(editing ? 'Entrada atualizada.' : `Entrada de ${formatMoney(cents)} salva.`);
      goBack();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar. Tente de novo.');
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!id) return;
    await deleteIncome(id);
    setConfirmDelete(false);
    toast('Entrada excluída.');
    goBack();
  }

  return (
    <Layout title={editing ? 'Editar entrada' : 'Nova entrada'} back hideNav>
      <form onSubmit={save} className="space-y-5 pb-24" noValidate>
        <div className="card py-6">
          <p className="text-center text-sm font-medium text-emerald-700 dark:text-emerald-400">Dinheiro que entrou</p>
          <MoneyInput cents={cents} onChange={setCents} autoFocus={!editing} />
        </div>

        <div>
          <span className="label">Tipo</span>
          <div className="flex flex-wrap gap-2">
            {INCOME_KINDS.map((k) => (
              <button key={k.value} type="button" className={kind === k.value ? 'chip-on' : 'chip-off'} onClick={() => setKind(k.value)}>
                <Glyph emoji={k.icon} size={18} /> {k.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="label" htmlFor="desc">Descrição (opcional)</label>
          <input
            id="desc"
            className="input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={`Ex.: "${incomeKind(kind).label} de dezembro"`}
            maxLength={140}
            enterKeyHint="done"
            autoComplete="off"
            autoCapitalize="sentences"
          />
        </div>

        <div>
          <span className="label">Data</span>
          <DateField value={receivedOn} onChange={setReceivedOn} />
        </div>

        {members.length > 1 && (
          <div>
            <span className="label">Quem recebeu</span>
            <div className="flex flex-wrap gap-2">
              {members.map((m) => (
                <button key={m.user_id} type="button" className={receivedBy === m.user_id ? 'chip-on' : 'chip-off'} onClick={() => setReceivedBy(m.user_id)}>
                  {m.display_name}{m.user_id === userId ? ' (eu)' : ''}
                </button>
              ))}
            </div>
          </div>
        )}

        {error && <div className="error-box" role="alert">{error}</div>}

        {editing && (
          <button type="button" className="btn-ghost w-full text-red-600 dark:text-red-400" onClick={() => setConfirmDelete(true)}>
            <IconTrash /> Excluir entrada
          </button>
        )}

        <div className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#f4f6f5] from-70% to-transparent px-4 pt-6 pb-safe dark:from-[#0b1110]">
          <div className="mx-auto max-w-xl pb-4">
            <button type="submit" className="btn-primary w-full text-lg" disabled={saving}>
              {saving ? 'Salvando…' : editing ? 'Salvar alterações' : 'Salvar entrada'}
            </button>
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={confirmDelete}
        title="Excluir esta entrada?"
        message={`"${description || incomeKind(kind).label}" de ${formatMoney(cents)} será removida para vocês dois. Isso não pode ser desfeito.`}
        confirmLabel="Excluir"
        danger
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
      />
    </Layout>
  );
}
