import { describe, expect, it } from 'vitest';
import { suggestCategory, type CategorizeContext, type RuleRef } from './categorizer';
import { normalizeDescription, normalizeText } from './normalize';

const SLUGS = [
  'mercado', 'restaurantes', 'moradia', 'contas', 'transporte', 'saude', 'educacao',
  'lazer', 'vestuario', 'assinaturas', 'pets', 'presentes', 'outros',
];
const categories = SLUGS.map((slug) => ({ id: `cat-${slug}`, slug, archived_at: null as string | null }));
const ctx = (rules: RuleRef[] = []): CategorizeContext => ({ categories, rules });
const cat = (description: string, c = ctx()) => suggestCategory(description, c)!.categoryId.replace('cat-', '');

describe('normalização', () => {
  it('remove acentos, maiúsculas e pontuação', () => {
    expect(normalizeText('Pão & LEITE!!  Açaí')).toBe('pao leite acai');
  });
  it('gera padrão sem palavras vazias, números e dias da semana', () => {
    expect(normalizeDescription('Pizza na sexta à noite 2x').pattern).toBe('pizza 2x');
    expect(normalizeDescription('Padaria do João 15').pattern).toBe('padaria joao');
  });
});

describe('dicionário', () => {
  it.each([
    ['Gasolina posto Shell', 'transporte'],
    ['Uber', 'transporte'],
    ['uber pro trabalho', 'transporte'],
    ['99 pop', 'transporte'],
    ['pão e leite', 'mercado'],
    ['PÃO E LEITE', 'mercado'],
    ['dipirona', 'saude'],
    ['Dipirona e dorflex na Drogasil', 'saude'],
    ['pizza sexta à noite', 'restaurantes'],
    ['iFood', 'restaurantes'],
    ['aluguel dezembro', 'moradia'],
    ['conta de luz', 'contas'],
    ['Netflix', 'assinaturas'],
    ['ração do Thor', 'pets'],
    ['presente aniversário da mãe', 'presentes'],
    ['cinema', 'lazer'],
    ['tênis novo', 'vestuario'],
    ['mensalidade do curso de inglês', 'educacao'],
    ['compras no Assaí', 'mercado'],
    ['estacionamento shopping', 'transporte'],
  ])('"%s" -> %s', (description, expected) => {
    expect(cat(description)).toBe(expected);
  });

  it('aceita plural simples', () => {
    expect(cat('remedios')).toBe('saude');
    expect(cat('pizzas')).toBe('restaurantes');
  });

  it('não confunde pedaço de palavra (ex.: "uberlandia" não é Uber)', () => {
    const s = suggestCategory('viagem uberlandia', ctx())!;
    expect(s.categoryId).toBe('cat-lazer');
  });

  it('marca a origem como dicionário', () => {
    expect(suggestCategory('Uber', ctx())!.source).toBe('dicionario');
  });
});

describe('sem correspondência', () => {
  it('usa "Outros" e pede que o usuário escolha', () => {
    const s = suggestCategory('xyz qualquer coisa', ctx())!;
    expect(s.categoryId).toBe('cat-outros');
    expect(s.needsUserChoice).toBe(true);
    expect(s.source).toBe('padrao');
  });
});

describe('correções aprendidas', () => {
  const rule = (pattern: string, slug: string, extra: Partial<RuleRef> = {}): RuleRef => ({
    pattern,
    category_id: `cat-${slug}`,
    hits: 1,
    updated_at: '2026-12-01T10:00:00Z',
    ...extra,
  });

  it('têm prioridade sobre o dicionário', () => {
    // "padaria" está no dicionário como Mercado, mas o casal corrigiu para Restaurantes.
    expect(cat('padaria do joão')).toBe('mercado');
    expect(cat('padaria do joão', ctx([rule('padaria joao', 'restaurantes')]))).toBe('restaurantes');
  });

  it('valem para descrições parecidas (acento, maiúscula, números, dia da semana)', () => {
    const c = ctx([rule('padaria joao', 'restaurantes')]);
    expect(cat('Padaria João 2', c)).toBe('restaurantes');
    expect(cat('PADARIA DO JOAO sábado', c)).toBe('restaurantes');
  });

  it('reconhecem descrição nova que compartilha a palavra principal', () => {
    const c = ctx([rule('feira joana', 'mercado')]);
    expect(cat('feira da joana', c)).toBe('mercado');
    expect(suggestCategory('feira da joana', c)!.source).toBe('regra_aprendida');
  });

  it('ignoram regras de categorias arquivadas', () => {
    const archived = { categories: categories.map((c) => (c.slug === 'lazer' ? { ...c, archived_at: '2026-01-01' } : c)), rules: [rule('uber', 'lazer')] };
    expect(cat('uber', archived)).toBe('transporte');
  });

  it('desempatam pela correção mais confirmada', () => {
    const c = ctx([rule('bar ze', 'lazer', { hits: 1 }), rule('bar centro', 'restaurantes', { hits: 5 })]);
    expect(cat('bar', c)).toBe('restaurantes');
  });

  it('não usam correção pouco parecida', () => {
    const c = ctx([rule('presente mae', 'presentes')]);
    // só 1 de 3 palavras em comum: cai no dicionário
    expect(cat('mae farmacia remedio', c)).toBe('saude');
  });
});

describe('categoria renomeada', () => {
  it('o dicionário continua funcionando pelo identificador fixo (slug)', () => {
    const renamed = { categories: categories.map((c) => ({ ...c, id: c.slug === 'transporte' ? 'id-carro-e-transporte' : c.id })), rules: [] };
    expect(suggestCategory('Gasolina posto Shell', renamed)!.categoryId).toBe('id-carro-e-transporte');
  });
});
