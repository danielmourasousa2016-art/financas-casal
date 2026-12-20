/** Remove acentos, deixa minúsculo e troca pontuação por espaço: "Pão & Leite!" -> "pao leite" */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Palavras que não ajudam a reconhecer um gasto parecido
 * (artigos, preposições, dias da semana, horários).
 */
const STOPWORDS = new Set([
  'a', 'o', 'as', 'os', 'e', 'de', 'do', 'da', 'dos', 'das', 'em', 'no', 'na', 'nos', 'nas',
  'um', 'uma', 'uns', 'umas', 'com', 'pra', 'pro', 'para', 'por', 'pelo', 'pela', 'ao', 'aos', 'ate',
  'meu', 'minha', 'nosso', 'nossa', 'seu', 'sua',
  'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado', 'domingo', 'feira', 'fds',
  'hoje', 'ontem', 'manha', 'tarde', 'noite', 'madrugada', 'almoco', 'janta',
  'reais', 'real', 'rs', 'r',
]);

export interface NormalizedDescription {
  /** Texto completo normalizado, usado pelo dicionário. */
  text: string;
  /** Palavras significativas (sem números e sem palavras vazias). */
  tokens: string[];
  /** Palavras significativas juntas: chave usada para memorizar correções. */
  pattern: string;
}

export function normalizeDescription(description: string): NormalizedDescription {
  const text = normalizeText(description);
  const tokens = text
    .split(' ')
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t) && !/^\d+$/.test(t));
  const unique = [...new Set(tokens)];
  return { text, tokens: unique, pattern: unique.join(' ') };
}
