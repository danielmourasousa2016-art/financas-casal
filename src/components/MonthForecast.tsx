import { formatMoney } from '../lib/format';

interface Props {
  expenseCents: number;
  toPayCents: number;
  /** Quando houver entradas no mês, mostra também quanto sobra. */
  incomeCents?: number;
}

/** Gastos já lançados + contas que faltam pagar = total previsto do mês. */
export function MonthForecast({ expenseCents, toPayCents, incomeCents = 0 }: Props) {
  const total = expenseCents + toPayCents;
  const left = incomeCents - total;
  return (
    <dl className="space-y-1 border-t border-slate-200 pt-3 text-sm dark:border-slate-700">
      <div className="flex justify-between">
        <dt>Gastos lançados</dt>
        <dd className="tabular-nums">{formatMoney(expenseCents)}</dd>
      </div>
      <div className="flex justify-between">
        <dt>+ Contas a pagar</dt>
        <dd className="tabular-nums">{formatMoney(toPayCents)}</dd>
      </div>
      <div className="flex justify-between text-base font-bold">
        <dt>Total previsto</dt>
        <dd className="tabular-nums">{formatMoney(total)}</dd>
      </div>
      {incomeCents > 0 && (
        <div className={`flex justify-between ${left < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
          <dt>{left < 0 ? 'Vai faltar' : 'Vai sobrar'}</dt>
          <dd className="font-semibold tabular-nums">{formatMoney(Math.abs(left))}</dd>
        </div>
      )}
    </dl>
  );
}
