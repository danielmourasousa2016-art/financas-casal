import { describe, expect, it } from 'vitest';
import { DRAWINGS } from '../components/CategoryIcon';
import { CATEGORY_ICONS, resolveIcon, searchIcons, suggestIcon } from './categoryIcons';

describe('desenho da categoria', () => {
  it.each([
    ['Mercado', '🛒', '🛒'],
    ['Restaurantes e Delivery', '🍕', '🍕'],
    ['Moradia', '🏠', '🏠'],
    ['Contas da Casa', '💡', '💡'],
    ['Transporte', '🚗', '🚗'],
    ['Saúde', '💊', '💊'],
    ['Educação', '📚', '📚'],
    ['Lazer', '🎉', '🎉'],
    ['Vestuário', '👕', '👚'],
    ['Assinaturas', '📺', '📺'],
    ['Pets', '🐾', '🐾'],
    ['Presentes', '🎁', '🎁'],
    ['Outros', '🏷️', '📦'],
    ['Filhos', '👶', '👶'],
    ['Jogos', '🏷️', '🎮'],
    ['Igreja', '🏷️', '⛪'],
    ['Loja da taysa', '👕', '🏪'],
  ])('%s: o que está gravado e o nome levam ao desenho certo', (name, icon, expected) => {
    expect(resolveIcon({ name, icon })).toBe(expected);
    expect(suggestIcon(name)).toBe(expected);
  });

  it('respeita o desenho escolhido, mesmo que o nome indique outro', () => {
    expect(resolveIcon({ name: 'Jogos', icon: '🎁' })).toBe('🎁');
    expect(resolveIcon({ name: 'Loja da taysa', icon: '👚' })).toBe('👚');
  });

  it('usa a etiqueta quando não reconhece o nome', () => {
    expect(suggestIcon('Xyz')).toBeNull();
    expect(resolveIcon({ name: 'Xyz', icon: '🏷️' })).toBe('🔖');
    expect(resolveIcon(undefined)).toBe('🔖');
  });

  it('compara palavras inteiras', () => {
    expect(suggestIcon('Casamento')).toBe('🥳');
    expect(suggestIcon('Barco')).toBeNull();
  });

  it.each([
    ['Conta de luz', '🔆'],
    ['Casa de praia', '🏖️'],
    ['Loja de roupas', '👚'],
    ['Plano de saúde', '💊'],
    ['Farmácia', '💉'],
    ['Cartões', '💳'],
    ['Ração do cachorro', '🦴'],
    ['Pais', '👨‍👩‍👧'],
    ['Gás', '🔥'],
  ])('sugere pelo nome: %s', (name, expected) => {
    expect(suggestIcon(name)).toBe(expected);
  });

  it('busca sem acento, pelo começo da palavra', () => {
    const found = (q: string) => searchIcons(q).flatMap((g) => g.icons.map((i) => i.label));
    expect(found('onib')).toEqual(['Ônibus']);
    expect(found('Dízimo')).toEqual(['Dízimo e oferta']);
    expect(found('zzz')).toEqual([]);
    expect(found('')).toHaveLength(CATEGORY_ICONS.length);
  });

  it('tem um desenho para cada item', () => {
    expect(CATEGORY_ICONS.filter((o) => !DRAWINGS[o.emoji])).toEqual([]);
  });

  it('não repete desenho na lista', () => {
    expect(new Set(CATEGORY_ICONS.map((o) => o.emoji)).size).toBe(CATEGORY_ICONS.length);
  });
});
