import { describe, expect, it } from 'vitest';
import { reportToCsv, reportToPdf } from './export';
import { buildReport } from './report';
import type { Expense } from './types';

const e = (id: string, spent_on: string, amount_cents: number, category_id: string, spent_by: string, description: string): Expense => ({
  id, family_id: 'f', amount_cents, description, spent_on, spent_by, category_id, payment_method: 'pix', category_source: 'manual',
  created_by: spent_by, created_at: `${spent_on}T12:00:00Z`, updated_at: `${spent_on}T12:00:00Z`, deleted_at: null,
});
const cats = [{ id: 'm', name: 'Mercado', color: '#16a34a' }, { id: 't', name: 'Transporte', color: '#2563eb' }];
const people = [{ id: 'u1', name: 'Daniel' }, { id: 'u2', name: 'Ana' }];
const data = [
  e('1', '2026-12-02', 125000, 'm', 'u1', 'Compras do mês; "Assaí"'),
  e('2', '2026-12-03', 4590, 't', 'u2', 'Gasolina posto Shell ⛽'),
];
const report = buildReport(data, { range: { start: '2026-12-01', end: '2026-12-31' }, people: [], categories: [] }, cats, people);

describe('exportação', () => {
  it('CSV em padrão brasileiro com total', () => {
    const csv = reportToCsv(report, cats, people);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.slice(1).split('\r\n');
    expect(lines[0]).toBe('Data;Descrição;Categoria;Quem gastou;Forma de pagamento;Valor (R$)');
    expect(lines).toContain('02/12/2026;"Compras do mês; ""Assaí""";Mercado;Daniel;Pix;1250,00');
    expect(lines[lines.length - 1]).toBe(';TOTAL;;;;1295,90');
  });

  it('PDF válido', async () => {
    const blob = reportToPdf(report, cats, people, 'Este mês', 'Daniel e Ana');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const head = new TextDecoder().decode(bytes.slice(0, 5));
    expect(head).toBe('%PDF-');
    expect(bytes.length).toBeGreaterThan(2000);
    if (process.env.PDF_OUT) (await import('node:fs')).writeFileSync(process.env.PDF_OUT, bytes);
  });
});
