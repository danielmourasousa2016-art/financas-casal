import { describe, expect, it } from 'vitest';
import { CATEGORY_ICONS, resolveIcon, suggestIcon } from './categoryIcons';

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
    expect(suggestIcon('Casamento')).toBe('🎂');
    expect(suggestIcon('Barco')).toBeNull();
  });

  it('não repete desenho na lista', () => {
    expect(new Set(CATEGORY_ICONS.map((o) => o.emoji)).size).toBe(CATEGORY_ICONS.length);
  });
});
