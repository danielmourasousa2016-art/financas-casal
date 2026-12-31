import { resolveIcon } from '../lib/categoryIcons';
import { PERIOD_LABELS, type DateRange, type PeriodKind } from '../lib/dates';
import type { Category, Profile } from '../lib/types';

export interface FilterValue {
  period: PeriodKind;
  custom: DateRange;
  person: string; // '' = todos
  category: string; // '' = todas
}

interface Props {
  value: FilterValue;
  onChange: (v: FilterValue) => void;
  members: Profile[];
  categories: Category[];
  periods?: PeriodKind[];
}

export function Filters({ value, onChange, members, categories, periods = ['este_mes', 'mes_passado', 'este_ano', 'personalizado'] }: Props) {
  const set = (patch: Partial<FilterValue>) => onChange({ ...value, ...patch });
  return (
    <div className="space-y-3">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="group" aria-label="Período">
        {periods.map((p) => (
          <button key={p} type="button" className={`${value.period === p ? 'chip-on' : 'chip-off'} shrink-0`} onClick={() => set({ period: p })}>
            {PERIOD_LABELS[p]}
          </button>
        ))}
      </div>
      {value.period === 'personalizado' && (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="de">De</label>
            <input id="de" type="date" className="input" value={value.custom.start} onChange={(e) => e.target.value && set({ custom: { ...value.custom, start: e.target.value } })} />
          </div>
          <div>
            <label className="label" htmlFor="ate">Até</label>
            <input id="ate" type="date" className="input" value={value.custom.end} onChange={(e) => e.target.value && set({ custom: { ...value.custom, end: e.target.value } })} />
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <div>
        <label className="label mb-1" htmlFor="filtro-pessoa">Pessoa</label>
        <select id="filtro-pessoa" className="input truncate" value={value.person} onChange={(e) => set({ person: e.target.value })}>
          <option value="">Todas</option>
          {members.map((m) => (
            <option key={m.user_id} value={m.user_id}>{m.display_name}</option>
          ))}
        </select>
        </div>
        <div>
        <label className="label mb-1" htmlFor="filtro-categoria">Categoria</label>
        <select id="filtro-categoria" className="input truncate" value={value.category} onChange={(e) => set({ category: e.target.value })}>
          <option value="">Todas</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{resolveIcon(c)} {c.name}{c.archived_at ? ' (arquivada)' : ''}</option>
          ))}
        </select>
        </div>
      </div>
    </div>
  );
}
