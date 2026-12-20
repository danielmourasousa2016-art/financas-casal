import { forwardRef } from 'react';
import { digitsToCents, formatMoney } from '../lib/format';

interface Props {
  cents: number;
  onChange: (cents: number) => void;
  id?: string;
  autoFocus?: boolean;
}

/**
 * Campo de valor estilo "caixa eletrônico": cada dígito digitado entra pela direita.
 * Ex.: digitar 4 5 9 0 -> R$ 45,90. Abre o teclado numérico no celular.
 */
export const MoneyInput = forwardRef<HTMLInputElement, Props>(function MoneyInput({ cents, onChange, id, autoFocus }, ref) {
  return (
    <input
      ref={ref}
      id={id}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      autoFocus={autoFocus}
      aria-label="Valor"
      className="w-full bg-transparent text-center text-4xl font-bold tabular-nums outline-none placeholder:text-slate-300"
      value={cents ? formatMoney(cents) : ''}
      placeholder="R$ 0,00"
      onChange={(e) => onChange(digitsToCents(e.target.value))}
      onFocus={(e) => {
        const el = e.currentTarget;
        requestAnimationFrame(() => el.setSelectionRange(el.value.length, el.value.length));
      }}
    />
  );
});
