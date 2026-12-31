import { normalizeText } from './categorize/normalize';

/**
 * Cada desenho é guardado no banco como um emoji. Assim o banco não muda, e um celular
 * que ainda não atualizou o app continua mostrando uma imagem válida.
 */
export interface CategoryIconOption {
  emoji: string;
  label: string;
  /** Palavras (sem acento, no singular) que indicam este desenho pelo nome da categoria. */
  words: string[];
}

/** Etiqueta antiga: nunca foi uma escolha de verdade, então o nome decide o desenho. */
export const GENERIC_ICON = '🏷️';
/**
 * Camisa da lista antiga, que não tinha loja, bolsa etc. Se o nome indicar outra coisa,
 * o nome vence. Quem escolhe roupa na lista nova grava 👚, que é sempre respeitado.
 */
const OLD_SHIRT = '👕';
const CLOTHES = '👚';

/** A ordem importa: vale o primeiro que combinar com o nome (o mais específico vem antes). */
export const CATEGORY_ICONS: CategoryIconOption[] = [
  { emoji: '🛒', label: 'Mercado', words: ['mercado', 'supermercado', 'compra', 'feira', 'hortifruti', 'acougue', 'atacado'] },
  { emoji: '🍕', label: 'Restaurante', words: ['restaurante', 'delivery', 'lanche', 'comida', 'alimentacao', 'refeicao', 'ifood', 'pizza', 'pizzaria'] },
  { emoji: '☕', label: 'Café', words: ['cafe', 'cafeteria', 'padaria'] },
  { emoji: '🍺', label: 'Bebidas', words: ['bebida', 'bar', 'cerveja', 'balada'] },
  { emoji: '💡', label: 'Contas', words: ['conta', 'boleto', 'luz', 'energia', 'agua', 'fatura'] },
  { emoji: '📱', label: 'Celular', words: ['celular', 'telefone', 'internet'] },
  { emoji: '🧹', label: 'Limpeza', words: ['limpeza', 'faxina', 'diarista'] },
  { emoji: '🔧', label: 'Manutenção', words: ['manutencao', 'reforma', 'conserto', 'obra', 'oficina', 'ferramenta', 'mecanico'] },
  { emoji: '🛋️', label: 'Móveis', words: ['movel', 'moveis', 'decoracao', 'eletrodomestico'] },
  { emoji: '⛽', label: 'Combustível', words: ['combustivel', 'gasolina', 'etanol', 'posto'] },
  { emoji: '🏍️', label: 'Moto', words: ['moto', 'bicicleta', 'bike'] },
  { emoji: '🚗', label: 'Transporte', words: ['transporte', 'carro', 'uber', 'onibus', 'veiculo', 'estacionamento', 'pedagio'] },
  { emoji: '🏋️', label: 'Academia', words: ['academia', 'treino', 'esporte', 'futebol', 'ginastica', 'crossfit'] },
  { emoji: '💊', label: 'Saúde', words: ['saude', 'farmacia', 'remedio', 'medico', 'hospital', 'dentista', 'terapia'] },
  { emoji: '💇', label: 'Cabelo', words: ['cabelo', 'cabeleireiro', 'barbearia', 'barbeiro', 'salao'] },
  { emoji: '💄', label: 'Beleza', words: ['beleza', 'maquiagem', 'cosmetico', 'estetica', 'unha', 'perfume'] },
  { emoji: '👶', label: 'Filhos', words: ['filho', 'filha', 'bebe', 'crianca', 'fralda', 'nenem'] },
  { emoji: '🎮', label: 'Jogos', words: ['jogo', 'game', 'videogame', 'playstation', 'xbox', 'aposta'] },
  { emoji: '⛪', label: 'Igreja', words: ['igreja', 'dizimo', 'oferta', 'culto', 'missa', 'paroquia'] },
  { emoji: '🤝', label: 'Doações', words: ['doacao', 'doacoes', 'caridade', 'ajuda'] },
  { emoji: '📚', label: 'Educação', words: ['educacao', 'escola', 'faculdade', 'curso', 'livro', 'estudo', 'material escolar'] },
  { emoji: '✈️', label: 'Viagem', words: ['viagem', 'viagens', 'ferias', 'passeio', 'hotel', 'turismo'] },
  { emoji: '🎂', label: 'Festa', words: ['festa', 'aniversario', 'casamento'] },
  { emoji: '🎉', label: 'Lazer', words: ['lazer', 'diversao', 'cinema', 'show', 'entretenimento'] },
  { emoji: '📺', label: 'Assinaturas', words: ['assinatura', 'streaming', 'netflix', 'spotify', 'tv'] },
  { emoji: '🐾', label: 'Pets', words: ['pet', 'cachorro', 'gato', 'veterinario', 'racao', 'animal', 'animais'] },
  { emoji: '🎁', label: 'Presentes', words: ['presente'] },
  { emoji: CLOTHES, label: 'Roupas', words: ['vestuario', 'roupa', 'calcado', 'sapato', 'moda', 'tenis'] },
  { emoji: '💳', label: 'Cartão', words: ['cartao', 'cartoes', 'credito', 'parcela'] },
  { emoji: '🏦', label: 'Banco', words: ['banco', 'imposto', 'taxa', 'tarifa', 'emprestimo', 'financiamento', 'divida'] },
  { emoji: '🐷', label: 'Economias', words: ['poupanca', 'investimento', 'reserva', 'economia'] },
  { emoji: '💼', label: 'Trabalho', words: ['trabalho', 'empresa', 'negocio', 'escritorio'] },
  { emoji: '🏪', label: 'Loja', words: ['loja', 'lojinha', 'comercio', 'shopping'] },
  { emoji: '🏠', label: 'Moradia', words: ['moradia', 'casa', 'aluguel', 'condominio', 'apartamento', 'lar'] },
  { emoji: '📦', label: 'Outros', words: ['outro', 'outra', 'diverso', 'geral'] },
  { emoji: '🔖', label: 'Etiqueta', words: [] },
];

/** Desenho que combina com o nome da categoria, ou null se nenhuma palavra for reconhecida. */
export function suggestIcon(name: string): string | null {
  const text = normalizeText(name);
  const words = new Set(text.split(' ').flatMap((w) => (w.endsWith('s') ? [w, w.slice(0, -1)] : [w])));
  const match = CATEGORY_ICONS.find((o) => o.words.some((w) => (w.includes(' ') ? text.includes(w) : words.has(w))));
  return match?.emoji ?? null;
}

/** Emoji que representa a categoria: a escolha da pessoa ou, na falta dela, o nome. */
export function resolveIcon(category: { name: string; icon: string } | undefined): string {
  if (!category) return '🔖';
  const { icon, name } = category;
  if (!icon || icon === GENERIC_ICON) return suggestIcon(name) ?? '🔖';
  if (icon === OLD_SHIRT) return suggestIcon(name) ?? CLOTHES;
  return icon;
}
