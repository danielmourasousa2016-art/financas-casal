import { describe, expect, it } from 'vitest';
import { digitsToCents, formatDate, formatMoney, formatMoneyPlain, parseDateBR, parseMoney } from './format';
import { todayISO } from './dates';

describe('formatação brasileira', () => {
  it('valores em reais', () => {
    expect(formatMoney(123456)).toBe('R$ 1.234,56');
    expect(formatMoney(5)).toBe('R$ 0,05');
    expect(formatMoneyPlain(123456)).toBe('1234,56');
  });
  it('digitação estilo caixa eletrônico', () => {
    expect(digitsToCents('4590')).toBe(4590);
    expect(digitsToCents('R$ 45,90')).toBe(4590);
    expect(digitsToCents('R$ 45,9')).toBe(459); // apagou um dígito
  });
  it('lê valores digitados', () => {
    expect(parseMoney('1.234,56')).toBe(123456);
    expect(parseMoney('R$ 10')).toBe(1000);
    expect(parseMoney('10,5')).toBe(1050);
    expect(parseMoney('abc')).toBeNull();
  });
  it('datas DD/MM/AAAA', () => {
    expect(formatDate('2026-12-19')).toBe('19/12/2026');
    expect(parseDateBR('31/02/2026')).toBeNull();
    expect(parseDateBR('29/02/2028')).toBe('2028-02-29');
  });
  it('"hoje" usa o fuso de São Paulo', () => {
    // 19/12/2026 01:30 UTC ainda é 18/12/2026 em São Paulo (UTC-3)
    expect(todayISO(new Date('2026-12-19T01:30:00Z'))).toBe('2026-12-18');
    expect(todayISO(new Date('2026-12-19T03:30:00Z'))).toBe('2026-12-19');
  });
});
