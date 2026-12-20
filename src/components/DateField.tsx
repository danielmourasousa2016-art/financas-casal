import { addDays, todayISO } from '../lib/dates';
import { formatDate } from '../lib/format';

interface Props {
  value: string;
  onChange: (iso: string) => void;
  id?: string;
}

/**
 * Mostra a data sempre como DD/MM/AAAA. Por cima fica o seletor de data nativo do celular
 * (invisível), que abre ao tocar.
 */
export function DateField({ value, onChange, id }: Props) {
  const today = todayISO();
  const yesterday = addDays(today, -1);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={value === today ? 'chip-on' : 'chip-off'} onClick={() => onChange(today)}>
        Hoje
      </button>
      <button type="button" className={value === yesterday ? 'chip-on' : 'chip-off'} onClick={() => onChange(yesterday)}>
        Ontem
      </button>
      <label className={`relative ${value !== today && value !== yesterday ? 'chip-on' : 'chip-off'}`}>
        📅 {formatDate(value)}
        <input
          id={id}
          type="date"
          value={value}
          max="2999-12-31"
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          aria-label="Escolher data"
        />
      </label>
    </div>
  );
}
