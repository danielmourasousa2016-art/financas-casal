import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate, formatMoney, formatMoneyPlain, formatPercent } from './format';
import { incomeKind, paymentLabel } from './types';
import type { NamedRef, Report } from './report';

/** CSV no padrão brasileiro (separador ";" e vírgula decimal), abre direto no Excel e no Google Planilhas. */
export function reportToCsv(report: Report, categories: NamedRef[], people: NamedRef[]): string {
  const esc = (v: string) => (/[";\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const header = ['Data', 'Descrição', 'Categoria', 'Quem gastou', 'Forma de pagamento', 'Valor (R$)'];
  const rows = report.expenses.map((e) => [
    formatDate(e.spent_on),
    e.description,
    categories.find((c) => c.id === e.category_id)?.name ?? '',
    people.find((p) => p.id === e.spent_by)?.name ?? '',
    paymentLabel(e.payment_method),
    formatMoneyPlain(e.amount_cents),
  ]);
  rows.push(['', 'TOTAL', '', '', '', formatMoneyPlain(report.totalCents)]);
  if (report.incomeCents !== null && report.balanceCents !== null) {
    rows.push([]);
    rows.push(['Data', 'Entrada', 'Tipo', 'Quem recebeu', '', 'Valor (R$)']);
    for (const i of report.incomes) {
      rows.push([
        formatDate(i.received_on),
        i.description,
        incomeKind(i.kind).label,
        people.find((p) => p.id === i.received_by)?.name ?? '',
        '',
        formatMoneyPlain(i.amount_cents),
      ]);
    }
    rows.push(['', 'TOTAL DE ENTRADAS', '', '', '', formatMoneyPlain(report.incomeCents)]);
    rows.push(['', 'SALDO (ENTRADAS - GASTOS)', '', '', '', formatMoneyPlain(report.balanceCents)]);
  }
  // BOM para o Excel reconhecer os acentos.
  return '\uFEFF' + [header, ...rows].map((r) => r.map(esc).join(';')).join('\r\n');
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Remove emojis e caracteres que a fonte padrão do PDF não desenha. */
function pdfSafe(text: string): string {
  return text
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/[^\u0000-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2022]/g, '')
    .trim();
}

export function reportToPdf(report: Report, categories: NamedRef[], people: NamedRef[], periodLabel: string, familyName: string): Blob {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 16;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('Relatório de despesas', margin, y);
  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(90);
  doc.text(pdfSafe(`${familyName} · ${periodLabel}: ${formatDate(report.filters.range.start)} a ${formatDate(report.filters.range.end)}`), margin, y);
  y += 5;
  const filtros: string[] = [];
  if (report.filters.people.length) filtros.push(`Pessoa: ${report.filters.people.map((id) => people.find((p) => p.id === id)?.name ?? '').join(', ')}`);
  if (report.filters.categories.length)
    filtros.push(`Categoria: ${report.filters.categories.map((id) => categories.find((c) => c.id === id)?.name ?? '').join(', ')}`);
  if (filtros.length) {
    doc.text(pdfSafe(filtros.join(' · ')), margin, y);
    y += 5;
  }
  doc.setTextColor(0);

  // Total e comparação
  y += 3;
  doc.setFontSize(12);
  doc.text('Total gasto', margin, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(pdfSafe(formatMoney(report.totalCents)), margin, y + 8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const comp =
    report.diffPercent === null
      ? 'Sem gastos no período anterior para comparar.'
      : `${report.diffCents >= 0 ? '+' : '-'}${formatMoney(Math.abs(report.diffCents))} (${report.diffCents >= 0 ? '+' : '-'}${formatPercent(Math.abs(report.diffPercent))}) em relação a ${formatDate(report.previousRange.start)} a ${formatDate(report.previousRange.end)} (${formatMoney(report.previousTotalCents)})`;
  doc.text(pdfSafe(comp), margin, y + 14);
  y += 22;

  // Resumo
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Resumo', margin, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  for (const line of report.summary) {
    const wrapped = doc.splitTextToSize(pdfSafe(`• ${line}`), pageW - margin * 2);
    doc.text(wrapped, margin, y);
    y += wrapped.length * 5;
  }
  y += 3;

  // Gráfico de barras por categoria
  if (report.byCategory.length) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Gastos por categoria', margin, y);
    y += 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const labelW = 48;
    const valueW = 42;
    const barMax = pageW - margin * 2 - labelW - valueW;
    const max = report.byCategory[0].totalCents || 1;
    for (const line of report.byCategory) {
      if (y > 275) {
        doc.addPage();
        y = 16;
      }
      doc.setTextColor(30);
      doc.text(pdfSafe(line.name), margin, y + 3.5, { maxWidth: labelW - 2 });
      const w = Math.max(0.8, (line.totalCents / max) * barMax);
      doc.setFillColor(...hexToRgb(line.color));
      doc.rect(margin + labelW, y, w, 4.5, 'F');
      doc.text(pdfSafe(`${formatMoney(line.totalCents)} · ${formatPercent(line.percent)}`), margin + labelW + w + 2, y + 3.5);
      y += 6.5;
    }
    doc.setTextColor(0);
    y += 2;
  }

  const R = (content: string) => ({ content, styles: { halign: 'right' as const } });
  const tableStyles = { font: 'helvetica', fontSize: 9, cellPadding: 1.8 };
  const headStyles = { fillColor: [5, 150, 105] as [number, number, number], textColor: 255 };
  const next = () => ((doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY ?? y) + 8;

  autoTable(doc, {
    startY: y,
    head: [['Categoria', R('Lançamentos'), R('Valor'), R('%')]],
    body: report.byCategory.map((c) => [pdfSafe(c.name), String(c.count), pdfSafe(formatMoney(c.totalCents)), formatPercent(c.percent)]),
    foot: [['Total', R(String(report.count)), R(pdfSafe(formatMoney(report.totalCents))), R(report.count ? '100%' : '0%')]],
    styles: tableStyles,
    headStyles,
    footStyles: { fillColor: [241, 245, 249], textColor: 20, fontStyle: 'bold' },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
    margin: { left: margin, right: margin },
  });

  autoTable(doc, {
    startY: next(),
    head: [['Pessoa', R('Lançamentos'), R('Valor'), R('%')]],
    body: report.byPerson.map((p) => [pdfSafe(p.name), String(p.count), pdfSafe(formatMoney(p.totalCents)), formatPercent(p.percent)]),
    styles: tableStyles,
    headStyles,
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
    margin: { left: margin, right: margin },
  });

  const catName = (id: string) => pdfSafe(categories.find((c) => c.id === id)?.name ?? '');
  const personName = (id: string) => pdfSafe(people.find((p) => p.id === id)?.name ?? '');

  autoTable(doc, {
    startY: next(),
    head: [['5 maiores gastos', 'Data', 'Categoria', R('Valor')]],
    body: report.top5.map((e) => [pdfSafe(e.description), formatDate(e.spent_on), catName(e.category_id), pdfSafe(formatMoney(e.amount_cents))]),
    styles: tableStyles,
    headStyles,
    columnStyles: { 3: { halign: 'right' } },
    margin: { left: margin, right: margin },
  });

  autoTable(doc, {
    startY: next(),
    head: [['Data', 'Descrição', 'Categoria', 'Quem', 'Pagamento', R('Valor')]],
    body: report.expenses.map((e) => [
      formatDate(e.spent_on),
      pdfSafe(e.description),
      catName(e.category_id),
      personName(e.spent_by),
      paymentLabel(e.payment_method),
      pdfSafe(formatMoney(e.amount_cents)),
    ]),
    foot: [['', 'Total', '', '', '', R(pdfSafe(formatMoney(report.totalCents)))]],
    styles: { ...tableStyles, fontSize: 8 },
    headStyles,
    footStyles: { fillColor: [241, 245, 249], textColor: 20, fontStyle: 'bold' },
    columnStyles: { 5: { halign: 'right' } },
    margin: { left: margin, right: margin },
  });

  if (report.incomeCents !== null && report.balanceCents !== null && report.incomes.length) {
    autoTable(doc, {
      startY: next(),
      head: [['Data', 'Entrada', 'Tipo', 'Quem recebeu', R('Valor')]],
      body: report.incomes.map((i) => [
        formatDate(i.received_on),
        pdfSafe(i.description),
        incomeKind(i.kind).label,
        personName(i.received_by),
        pdfSafe(formatMoney(i.amount_cents)),
      ]),
      foot: [
        ['', 'Total de entradas', '', '', R(pdfSafe(formatMoney(report.incomeCents)))],
        ['', 'Saldo (entradas - gastos)', '', '', R(pdfSafe(formatMoney(report.balanceCents)))],
      ],
      styles: { ...tableStyles, fontSize: 8 },
      headStyles,
      footStyles: { fillColor: [241, 245, 249], textColor: 20, fontStyle: 'bold' },
      columnStyles: { 4: { halign: 'right' } },
      margin: { left: margin, right: margin },
    });
  }

  // Rodapé com número da página
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(`Página ${i} de ${pages}`, pageW - margin, doc.internal.pageSize.getHeight() - 8, { align: 'right' });
  }

  return doc.output('blob');
}

/**
 * Compartilha o arquivo pelo menu do celular (WhatsApp, e-mail, Drive...).
 * Se o aparelho não permitir, faz o download.
 * Retorna 'compartilhado', 'baixado' ou 'cancelado'.
 */
export async function shareOrDownload(blob: Blob, filename: string, preferShare: boolean): Promise<'compartilhado' | 'baixado' | 'cancelado'> {
  const file = new File([blob], filename, { type: blob.type });
  if (preferShare && typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return 'compartilhado';
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return 'cancelado';
      // Se falhar por outro motivo, cai para o download.
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'baixado';
}
