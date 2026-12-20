import { KEYWORDS, SLUG_PRIORITY } from './dictionary';
import { normalizeDescription, normalizeText } from './normalize';
import type { CategorySource } from '../types';

export interface CategoryRef {
  id: string;
  slug: string | null;
  archived_at: string | null;
}

export interface RuleRef {
  pattern: string;
  category_id: string;
  hits: number;
  updated_at: string;
}

export interface CategorizeContext {
  categories: CategoryRef[];
  rules: RuleRef[];
}

export interface CategorySuggestion {
  categoryId: string;
  source: CategorySource;
  /** 0 a 1: quão confiante é a sugestão. */
  confidence: number;
  /** true quando não houve correspondência: o app pede que o usuário escolha. */
  needsUserChoice: boolean;
  /** Palavra ou correção que levou à sugestão (para depuração e para explicar ao usuário). */
  matched?: string;
}

/**
 * Um "provedor" de categoria. A cadeia padrão usa:
 *   1. correções memorizadas  2. dicionário  3. "Outros".
 * No futuro, um provedor de IA pode ser inserido entre o dicionário e "Outros"
 * (veja `aiProvider.ts`), sem mudar o restante do app.
 */
export interface CategoryProvider {
  name: string;
  suggest(description: string, ctx: CategorizeContext): CategorySuggestion | null;
}

function activeCategory(ctx: CategorizeContext, id: string): CategoryRef | undefined {
  return ctx.categories.find((c) => c.id === id && !c.archived_at);
}

/** Mínimo de semelhança (palavras em comum / palavras da nova descrição) para usar uma correção. */
const RULE_MIN_SCORE = 0.5;

export const learnedRulesProvider: CategoryProvider = {
  name: 'regras_aprendidas',
  suggest(description, ctx) {
    const { pattern, tokens } = normalizeDescription(description);
    if (!pattern) return null;

    const exact = ctx.rules.find((r) => r.pattern === pattern && activeCategory(ctx, r.category_id));
    if (exact) {
      return { categoryId: exact.category_id, source: 'regra_aprendida', confidence: 1, needsUserChoice: false, matched: exact.pattern };
    }

    let best: { rule: RuleRef; common: number; score: number } | null = null;
    for (const rule of ctx.rules) {
      if (!activeCategory(ctx, rule.category_id)) continue;
      const ruleTokens = rule.pattern.split(' ');
      const common = tokens.filter((t) => ruleTokens.includes(t)).length;
      if (common === 0) continue;
      const score = common / tokens.length;
      if (score < RULE_MIN_SCORE) continue;
      if (
        !best ||
        common > best.common ||
        (common === best.common && score > best.score) ||
        (common === best.common && score === best.score && rule.hits > best.rule.hits) ||
        (common === best.common && score === best.score && rule.hits === best.rule.hits && rule.updated_at > best.rule.updated_at)
      ) {
        best = { rule, common, score };
      }
    }
    if (!best) return null;
    return {
      categoryId: best.rule.category_id,
      source: 'regra_aprendida',
      confidence: Math.min(0.95, 0.6 + best.score * 0.35),
      needsUserChoice: false,
      matched: best.rule.pattern,
    };
  },
};

interface CompiledKeyword {
  slug: string;
  keyword: string;
  words: number;
  regex: RegExp;
}

const compiled: CompiledKeyword[] = Object.entries(KEYWORDS).flatMap(([slug, list]) =>
  list.map((raw) => {
    const keyword = normalizeText(raw);
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Palavra inteira, aceitando plural simples (s / es).
    return { slug, keyword, words: keyword.split(' ').length, regex: new RegExp(`(^| )${escaped}(s|es)?( |$)`) };
  }),
);

export const dictionaryProvider: CategoryProvider = {
  name: 'dicionario',
  suggest(description, ctx) {
    const text = normalizeText(description);
    if (!text) return null;
    // Pontuação por categoria: expressões mais longas pesam mais ("conta de luz" > "luz").
    const scores = new Map<string, { score: number; best: CompiledKeyword; bestWeight: number }>();
    for (const kw of compiled) {
      if (!kw.regex.test(text)) continue;
      const weight = kw.words * 10 + kw.keyword.length / 10;
      const cur = scores.get(kw.slug);
      if (!cur) scores.set(kw.slug, { score: weight, best: kw, bestWeight: weight });
      else {
        // Cada palavra extra da mesma categoria reforça a escolha.
        cur.score += weight / 2;
        if (weight > cur.bestWeight) {
          cur.best = kw;
          cur.bestWeight = weight;
        }
      }
    }
    const ranked = [...scores.entries()]
      .map(([slug, v]) => ({ slug, ...v, category: ctx.categories.find((c) => c.slug === slug && !c.archived_at) }))
      .filter((r) => r.category)
      .sort((a, b) => b.score - a.score || SLUG_PRIORITY.indexOf(a.slug) - SLUG_PRIORITY.indexOf(b.slug));
    const top = ranked[0];
    if (!top || !top.category) return null;
    return { categoryId: top.category.id, source: 'dicionario', confidence: 0.8, needsUserChoice: false, matched: top.best.keyword };
  },
};

export const DEFAULT_PROVIDERS: CategoryProvider[] = [learnedRulesProvider, dictionaryProvider];

/** Retorna a categoria "Outros" (ou a primeira ativa, se "Outros" tiver sido arquivada). */
export function fallbackCategory(ctx: CategorizeContext): CategoryRef | undefined {
  return ctx.categories.find((c) => c.slug === 'outros' && !c.archived_at) ?? ctx.categories.find((c) => !c.archived_at);
}

/** Sugere a categoria de um gasto a partir da descrição. */
export function suggestCategory(
  description: string,
  ctx: CategorizeContext,
  providers: CategoryProvider[] = DEFAULT_PROVIDERS,
): CategorySuggestion | null {
  for (const provider of providers) {
    const s = provider.suggest(description, ctx);
    if (s) return s;
  }
  const fallback = fallbackCategory(ctx);
  if (!fallback) return null;
  return { categoryId: fallback.id, source: 'padrao', confidence: 0, needsUserChoice: true };
}
