export const TIME_ZONE = 'America/Sao_Paulo';

const isoFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Data de hoje (AAAA-MM-DD) no fuso de São Paulo. */
export function todayISO(now: Date = new Date()): string {
  return isoFormatter.format(now);
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

function ymd(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function lastDayOfMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function daysBetweenInclusive(start: string, end: string): number {
  const a = Date.parse(`${start}T00:00:00Z`);
  const b = Date.parse(`${end}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000) + 1;
}

export type PeriodKind = 'este_mes' | 'mes_passado' | 'este_ano' | 'personalizado' | 'tudo';

export interface DateRange {
  start: string; // inclusive, AAAA-MM-DD
  end: string; // inclusive, AAAA-MM-DD
}

export const PERIOD_LABELS: Record<PeriodKind, string> = {
  este_mes: 'Este mês',
  mes_passado: 'Mês passado',
  este_ano: 'Este ano',
  personalizado: 'Personalizado',
  tudo: 'Tudo',
};

export function monthRange(y: number, m: number): DateRange {
  return { start: ymd(y, m, 1), end: ymd(y, m, lastDayOfMonth(y, m)) };
}

/** Intervalo do período escolhido. Para "personalizado", use o intervalo informado. */
export function periodRange(kind: PeriodKind, today: string = todayISO(), custom?: DateRange): DateRange {
  const [y, m] = today.split('-').map(Number);
  switch (kind) {
    case 'este_mes':
      return monthRange(y, m);
    case 'mes_passado':
      return m === 1 ? monthRange(y - 1, 12) : monthRange(y, m - 1);
    case 'este_ano':
      return { start: ymd(y, 1, 1), end: ymd(y, 12, 31) };
    case 'tudo':
      return { start: '1900-01-01', end: '2999-12-31' };
    case 'personalizado':
      if (!custom) throw new Error('Período personalizado sem datas');
      return custom.start <= custom.end ? custom : { start: custom.end, end: custom.start };
  }
}

/**
 * Período anterior equivalente:
 * - mês inteiro -> mês anterior inteiro
 * - ano inteiro -> ano anterior inteiro
 * - qualquer outro intervalo de N dias -> os N dias imediatamente antes
 */
export function previousRange(range: DateRange): DateRange {
  const [sy, sm, sd] = range.start.split('-').map(Number);
  const [ey, em, ed] = range.end.split('-').map(Number);
  const wholeMonth = sy === ey && sm === em && sd === 1 && ed === lastDayOfMonth(ey, em);
  if (wholeMonth) return sm === 1 ? monthRange(sy - 1, 12) : monthRange(sy, sm - 1);
  const wholeYear = sy === ey && sm === 1 && sd === 1 && em === 12 && ed === 31;
  if (wholeYear) return { start: ymd(sy - 1, 1, 1), end: ymd(sy - 1, 12, 31) };
  const days = daysBetweenInclusive(range.start, range.end);
  return { start: addDays(range.start, -days), end: addDays(range.start, -1) };
}

export function inRange(iso: string, range: DateRange): boolean {
  return iso >= range.start && iso <= range.end;
}

const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

export function monthName(iso: string): string {
  return MONTHS[Number(iso.slice(5, 7)) - 1];
}

/** Rótulo amigável para listas: "Hoje", "Ontem" ou "sex., 19/12/2026". */
export function friendlyDay(iso: string, today: string = todayISO()): string {
  if (iso === today) return 'Hoje';
  if (iso === addDays(today, -1)) return 'Ontem';
  const [y, m, d] = iso.split('-').map(Number);
  const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
  return `${weekday} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}
