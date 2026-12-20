const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** 123456 -> "R$ 1.234,56" (com espaço comum, para funcionar bem em PDF e CSV). */
export function formatMoney(cents: number): string {
  return brl.format(cents / 100).replace(/[\u00a0\u202f]/g, ' ');
}

/** 123456 -> "1234,56" (para CSV, sem símbolo nem separador de milhar). */
export function formatMoneyPlain(cents: number): string {
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const reais = Math.floor(abs / 100);
  const centavos = String(abs % 100).padStart(2, '0');
  return `${negative ? '-' : ''}${reais},${centavos}`;
}

/** Apenas os dígitos digitados viram centavos: "1234" -> 1234 (R$ 12,34). */
export function digitsToCents(input: string): number {
  const digits = input.replace(/\D/g, '').replace(/^0+/, '').slice(0, 9);
  return digits ? parseInt(digits, 10) : 0;
}

/** "1.234,56", "1234,5", "R$ 10" -> centavos. Retorna null se não for um valor válido. */
export function parseMoney(input: string): number | null {
  const clean = input.replace(/R\$/i, '').replace(/\s/g, '');
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(clean)) return null;
  const [inteiro, decimal = ''] = clean.replace(/\./g, '').split(',');
  return parseInt(inteiro, 10) * 100 + parseInt(decimal.padEnd(2, '0') || '0', 10);
}

/** "2026-12-19" -> "19/12/2026" */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/** "19/12/2026" -> "2026-12-19" (ou null se inválida). */
export function parseDateBR(br: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(br.trim());
  if (!m) return null;
  const [, d, mo, y] = m;
  const date = new Date(Date.UTC(+y, +mo - 1, +d));
  if (date.getUTCFullYear() !== +y || date.getUTCMonth() !== +mo - 1 || date.getUTCDate() !== +d) return null;
  return `${y}-${mo}-${d}`;
}

/** Percentual no formato brasileiro: 32.456 -> "32,5%" ; inteiro quando exato. */
export function formatPercent(value: number, decimals = 1): string {
  const rounded = Number(value.toFixed(decimals));
  return `${rounded.toLocaleString('pt-BR', { maximumFractionDigits: decimals })}%`;
}
