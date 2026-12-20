import type { CategorizeContext, CategorySuggestion } from './categorizer';

/**
 * PREPARADO PARA O FUTURO (não está ligado nesta versão).
 *
 * Para usar uma API de IA:
 * 1. Crie uma Supabase Edge Function (ex.: `categorizar`) que recebe a descrição e a lista de
 *    categorias, chama a API de IA no servidor e devolve o ID da categoria. A chave da API fica
 *    guardada como "secret" da Edge Function, NUNCA no código do app.
 * 2. Implemente `suggest` abaixo chamando `supabase.functions.invoke('categorizar', ...)`.
 * 3. Em `ExpenseForm`, quando `suggestCategory` devolver `needsUserChoice = true`, chame
 *    `aiProvider.suggest` e, se vier resposta, mostre a sugestão com origem "ia".
 *
 * A interface é assíncrona porque chamadas de rede levam tempo; a cadeia principal
 * (correções + dicionário) continua instantânea e funciona sem internet.
 */
export interface AsyncCategoryProvider {
  name: string;
  enabled: boolean;
  suggest(description: string, ctx: CategorizeContext): Promise<CategorySuggestion | null>;
}

export const aiProvider: AsyncCategoryProvider = {
  name: 'ia',
  enabled: false,
  async suggest() {
    return null;
  },
};
