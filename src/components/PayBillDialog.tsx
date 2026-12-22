import { useEffect, useRef, useState } from 'react';
import { useToast } from './Toast';
import { DateField } from './DateField';
import { MoneyInput } from './MoneyInput';
import type { BillItem } from '../lib/bills';
import { todayISO } from '../lib/dates';
import { payBill, setBillSkipped } from '../lib/repo';
import type { Profile } from '../lib/types';

interface Props {
  item: BillItem;
  members: Profile[];
  userId: string;
  onClose: () => void;
}

/** Confirma valor, data e quem pagou, e lança a conta como gasto. */
export function PayBillDialog({ item, members, userId, onClose }: Props) {
  const { bill, month } = item;
  const ref = useRef<HTMLDialogElement>(null);
  const toast = useToast();
  const [cents, setCents] = useState(bill.amount_cents);
  const [paidOn, setPaidOn] = useState(todayISO());
  const [paidBy, setPaidBy] = useState(members.some((m) => m.user_id === bill.paid_by) ? bill.paid_by : userId);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  async function run(action: () => Promise<void>, done: string) {
    try {
      await action();
      toast(done);
      onClose();
    } catch {
      toast('Não foi possível salvar. Tente de novo.', 'erro');
    }
  }

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(94vw,26rem)] rounded-2xl bg-white p-5 text-slate-900 shadow-xl backdrop:bg-black/50 dark:bg-slate-900 dark:text-slate-100"
    >
      <h2 className="text-lg font-bold">Pagar {bill.description}</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Confira o valor. Ele será lançado nos gastos.</p>
      <div className="my-4">
        <MoneyInput cents={cents} onChange={setCents} />
      </div>
      <span className="label">Data do pagamento</span>
      <DateField value={paidOn} onChange={setPaidOn} />
      {members.length > 1 && (
        <div className="mt-4">
          <span className="label">Quem pagou</span>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => (
              <button key={m.user_id} type="button" className={paidBy === m.user_id ? 'chip-on' : 'chip-off'} onClick={() => setPaidBy(m.user_id)}>
                {m.display_name}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button type="button" className="btn-secondary" onClick={onClose}>
          Cancelar
        </button>
        <button
          type="button"
          className="btn-primary"
          disabled={cents <= 0}
          onClick={() =>
            void run(
              () => payBill(bill, month, userId, { amount_cents: cents, spent_on: paidOn, spent_by: paidBy }),
              `${bill.description} lançada nos gastos.`,
            )
          }
        >
          Lançar
        </button>
      </div>
      <button
        type="button"
        className="btn-ghost mt-2 w-full text-sm"
        onClick={() => void run(() => setBillSkipped(bill.id, month, true), `${bill.description} pulada neste mês.`)}
      >
        Já lancei: pular este mês
      </button>
    </dialog>
  );
}
