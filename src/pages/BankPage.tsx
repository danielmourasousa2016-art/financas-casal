import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { IconBank } from '../components/Icons';
import { Layout } from '../components/Layout';
import { useToast } from '../components/Toast';
import { useFamily } from '../context/AuthContext';
import { bankLabel, bankTitle, matchingBill, possibleDuplicate, setBankStatus, type BankTransaction } from '../lib/bank';
import { openBills } from '../lib/bills';
import { friendlyDay, todayISO } from '../lib/dates';
import { formatMoney } from '../lib/format';
import { useBills, useExpenses } from '../lib/hooks';
import { payBill } from '../lib/repo';
import { useBankInbox } from '../lib/useBankInbox';

/** Pagamentos que vieram do banco: a pessoa confere e decide o que vira gasto. */
export default function BankPage() {
  const { familyId, userId } = useFamily();
  const navigate = useNavigate();
  const toast = useToast();
  const expenses = useExpenses(familyId);
  const bills = useBills(familyId);
  const today = todayISO();
  const { items, loadError, syncing, refresh, reload, remove } = useBankInbox(userId, expenses);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [showOthers, setShowOthers] = useState(false);
  const open = useMemo(() => (bills && expenses ? openBills(bills, expenses, today) : []), [bills, expenses, today]);

  const toReview = items?.filter((t) => t.kind === 'gasto') ?? [];
  const others = items?.filter((t) => t.kind !== 'gasto') ?? [];

  async function search() {
    setMessage(null);
    try {
      const r = await refresh();
      const parts = [r.added === 0 ? 'Nenhum pagamento novo.' : `${r.added} pagamento(s) novo(s).`];
      if (r.pix > 0) parts.push(`Nome de quem recebeu: veio em ${r.pixWithName} de ${r.pix} Pix.`);
      if (r.pixDocumentOnly) parts.push(`Em ${r.pixDocumentOnly}, o banco mandou só o CPF ou CNPJ.`);
      if (r.updatedAt) parts.push(`Dados do banco de ${new Date(r.updatedAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}.`);
      if (r.needsAttention) parts.push('A conexão com o banco precisa ser renovada no Pluggy Passport.');
      setMessage({ text: parts.join(' '), error: r.needsAttention });
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : 'Não foi possível buscar os pagamentos.', error: true });
    }
  }

  async function ignore(t: BankTransaction) {
    try {
      await setBankStatus(t.id, 'ignorado');
      remove(t.id);
      toast('Pagamento retirado da lista.', 'info');
    } catch {
      toast('Não foi possível salvar. Confira a internet e tente de novo.', 'erro');
    }
  }

  async function pay(t: BankTransaction, item: (typeof open)[number]) {
    try {
      // Primeiro tira da lista: assim o mesmo pagamento nunca é lançado duas vezes.
      await setBankStatus(t.id, 'lancado');
    } catch {
      toast('Não foi possível salvar. Confira a internet e tente de novo.', 'erro');
      return;
    }
    try {
      await payBill(item.bill, item.month, userId, { amount_cents: t.amount_cents, spent_on: t.occurred_on, spent_by: userId });
      remove(t.id);
      toast(`${item.bill.description} marcada como paga.`);
    } catch {
      await setBankStatus(t.id, 'novo').catch(() => undefined);
      await reload();
      toast('Não foi possível salvar. Tente de novo.', 'erro');
    }
  }

  const row = (t: BankTransaction) => {
    const duplicate = possibleDuplicate(t, expenses ?? []);
    const bill = t.kind === 'gasto' && !duplicate ? matchingBill(t, open) : undefined;
    return (
      <li key={t.id} className="p-4">
        <div className="flex items-center gap-3">
          <span className="tile bg-slate-100 text-slate-600 dark:bg-white/8 dark:text-slate-300" aria-hidden><IconBank /></span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{bankTitle(t)}</span>
            <span className="block text-sm text-slate-500 dark:text-slate-400">{[friendlyDay(t.occurred_on, today), bankLabel(t)].filter(Boolean).join(' · ')}</span>
          </span>
          <span className="shrink-0 font-semibold tabular-nums">{formatMoney(t.amount_cents)}</span>
        </div>
        {duplicate && (
          <p className="mt-1 text-sm text-amber-700 dark:text-amber-400">
            Talvez já lançado: "{duplicate.description}", {friendlyDay(duplicate.spent_on, today)}.
          </p>
        )}
        {bill && (
          <button type="button" className="btn-secondary mt-2 min-h-11 w-full text-sm" onClick={() => void pay(t, bill)}>
            É a conta "{bill.bill.description}": marcar como paga
          </button>
        )}
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button type="button" className="btn-ghost min-h-11 text-sm" onClick={() => void ignore(t)}>
            {duplicate ? 'Já lancei' : 'Ignorar'}
          </button>
          <button type="button" className="btn-soft min-h-11 text-sm" onClick={() => navigate('/novo', { state: { bank: t } })}>
            Lançar
          </button>
        </div>
      </li>
    );
  };

  return (
    <Layout title="Para conferir" back>
      <div className="card text-sm">
        <p>Pagamentos que saíram da sua conta. Só você vê esta lista. O que você lançar aparece para os dois.</p>
        <button type="button" className="btn-primary mt-3 w-full" disabled={syncing} onClick={() => void search()}>
          {syncing ? 'Buscando…' : 'Buscar pagamentos agora'}
        </button>
        {message && <p className={`mt-3 ${message.error ? 'text-red-600 dark:text-red-400' : ''}`} role="status">{message.text}</p>}
      </div>

      {items === null ? (
        <p className="p-4 text-slate-500">
          {loadError ? 'Não foi possível abrir a lista. Ela precisa de internet e da configuração do Open Finance.' : 'Carregando…'}
        </p>
      ) : (
        <>
          {toReview.length > 0 ? (
            <ul className="card mt-4 divide-y divide-slate-100 p-0 dark:divide-white/5">{toReview.map(row)}</ul>
          ) : (
            <EmptyState icon="✅" title="Nada para conferir">Quando houver pagamentos novos no banco, eles aparecem aqui.</EmptyState>
          )}
          {others.length > 0 && (
            <section className="mt-4">
              <button type="button" className="btn-ghost w-full text-sm" aria-expanded={showOthers} onClick={() => setShowOthers((v) => !v)}>
                {showOthers ? 'Esconder' : 'Ver'} entre contas e faturas ({others.length})
              </button>
              {showOthers && (
                <>
                  <p className="px-1 text-sm text-slate-500 dark:text-slate-400">Normalmente não são gastos novos, por isso ficam separados.</p>
                  <ul className="card mt-2 divide-y divide-slate-100 p-0 dark:divide-white/5">{others.map(row)}</ul>
                </>
              )}
            </section>
          )}
        </>
      )}
    </Layout>
  );
}
