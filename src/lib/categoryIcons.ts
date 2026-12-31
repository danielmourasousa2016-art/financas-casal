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

export interface CategoryIconGroup {
  name: string;
  icons: CategoryIconOption[];
}

/** Etiqueta antiga: nunca foi uma escolha de verdade, então o nome decide o desenho. */
export const GENERIC_ICON = '🏷️';
/**
 * Camisa da lista antiga, que não tinha loja, bolsa etc. Se o nome indicar outra coisa,
 * o nome vence. Quem escolhe roupa na lista nova grava 👚, que é sempre respeitado.
 */
const OLD_SHIRT = '👕';
const CLOTHES = '👚';

export const ICON_GROUPS: CategoryIconGroup[] = [
  {
    name: 'Comida',
    icons: [
      { emoji: '🛒', label: 'Mercado', words: ['mercado', 'supermercado', 'compra', 'feira', 'atacado', 'mercearia'] },
      { emoji: '🍕', label: 'Restaurante', words: ['restaurante', 'delivery', 'comida', 'alimentacao', 'refeicao', 'ifood', 'pizza', 'pizzaria', 'almoco', 'jantar'] },
      { emoji: '🍔', label: 'Lanche', words: ['lanche', 'lanchonete', 'hamburguer', 'salgado', 'fastfood'] },
      { emoji: '☕', label: 'Café', words: ['cafe', 'cafeteria'] },
      { emoji: '🥐', label: 'Padaria', words: ['padaria', 'pao', 'confeitaria'] },
      { emoji: '🥩', label: 'Açougue', words: ['acougue', 'carne', 'churrasco'] },
      { emoji: '🍗', label: 'Frango', words: ['frango', 'galinha'] },
      { emoji: '🐟', label: 'Peixaria', words: ['peixe', 'peixaria', 'sushi', 'japones'] },
      { emoji: '🍎', label: 'Frutas', words: ['fruta', 'hortifruti'] },
      { emoji: '🥕', label: 'Verduras', words: ['verdura', 'legume', 'horta', 'sacolao'] },
      { emoji: '🍦', label: 'Sorvete', words: ['sorvete', 'acai', 'sorveteria'] },
      { emoji: '🍬', label: 'Doces', words: ['doce', 'chocolate', 'bala', 'guloseima'] },
      { emoji: '🍺', label: 'Cerveja', words: ['bebida', 'bar', 'cerveja', 'balada', 'boteco'] },
      { emoji: '🍷', label: 'Vinho', words: ['vinho', 'adega'] },
      { emoji: '🥤', label: 'Refrigerante', words: ['refrigerante', 'suco'] },
    ],
  },
  {
    name: 'Casa',
    icons: [
      { emoji: '🏠', label: 'Moradia', words: ['moradia', 'casa', 'aluguel', 'condominio', 'apartamento', 'lar'] },
      { emoji: '💡', label: 'Contas', words: ['conta', 'boleto', 'fatura'] },
      { emoji: '🔆', label: 'Luz', words: ['luz', 'energia', 'eletricidade'] },
      { emoji: '💧', label: 'Água', words: ['agua', 'esgoto', 'saneamento'] },
      { emoji: '🔥', label: 'Gás', words: ['gas', 'botijao'] },
      { emoji: '🌐', label: 'Internet', words: ['internet', 'wifi', 'banda'] },
      { emoji: '📱', label: 'Celular', words: ['celular', 'telefone', 'recarga'] },
      { emoji: '🧹', label: 'Limpeza', words: ['limpeza', 'faxina', 'diarista'] },
      { emoji: '🧺', label: 'Lavanderia', words: ['lavanderia', 'lavadora'] },
      { emoji: '🛋️', label: 'Móveis', words: ['movel', 'moveis', 'decoracao', 'sofa'] },
      { emoji: '🛏️', label: 'Quarto', words: ['quarto', 'cama', 'colchao', 'enxoval'] },
      { emoji: '🧊', label: 'Eletrodomésticos', words: ['eletrodomestico', 'geladeira', 'fogao', 'cozinha'] },
      { emoji: '🔧', label: 'Manutenção', words: ['manutencao', 'conserto', 'oficina', 'mecanico', 'encanador'] },
      { emoji: '🎨', label: 'Reforma', words: ['reforma', 'pintura', 'obra', 'construcao'] },
      { emoji: '🔌', label: 'Elétrica', words: ['eletrica', 'eletricista'] },
      { emoji: '🔑', label: 'Chaves', words: ['chave', 'chaveiro'] },
      { emoji: '🌷', label: 'Jardim', words: ['jardim', 'flor', 'planta', 'floricultura', 'jardinagem'] },
      { emoji: '🔒', label: 'Segurança', words: ['seguranca', 'seguro', 'alarme'] },
    ],
  },
  {
    name: 'Transporte',
    icons: [
      { emoji: '🚗', label: 'Carro', words: ['transporte', 'carro', 'veiculo', 'ipva'] },
      { emoji: '🚕', label: 'Táxi e aplicativo', words: ['taxi', 'uber', '99', 'corrida'] },
      { emoji: '🚌', label: 'Ônibus', words: ['onibus', 'passagem'] },
      { emoji: '🚆', label: 'Trem e metrô', words: ['trem', 'metro'] },
      { emoji: '🏍️', label: 'Moto', words: ['moto', 'motocicleta'] },
      { emoji: '🚲', label: 'Bicicleta', words: ['bicicleta', 'bike', 'ciclismo'] },
      { emoji: '⛽', label: 'Combustível', words: ['combustivel', 'gasolina', 'etanol', 'posto', 'diesel'] },
      { emoji: '🅿️', label: 'Estacionamento', words: ['estacionamento', 'garagem'] },
      { emoji: '🛣️', label: 'Pedágio', words: ['pedagio', 'estrada'] },
      { emoji: '🚚', label: 'Frete e mudança', words: ['frete', 'mudanca', 'entrega', 'caminhao'] },
    ],
  },
  {
    name: 'Saúde e beleza',
    icons: [
      { emoji: '💊', label: 'Saúde', words: ['saude'] },
      { emoji: '💉', label: 'Farmácia', words: ['farmacia', 'remedio', 'medicamento', 'vitamina', 'suplemento'] },
      { emoji: '🩺', label: 'Médico', words: ['medico', 'consulta', 'exame', 'convenio'] },
      { emoji: '🏥', label: 'Hospital', words: ['hospital', 'clinica', 'cirurgia'] },
      { emoji: '🦷', label: 'Dentista', words: ['dentista', 'dente', 'ortodontia'] },
      { emoji: '🧠', label: 'Terapia', words: ['terapia', 'psicologo', 'psicologa', 'psiquiatra'] },
      { emoji: '👓', label: 'Óculos', words: ['oculos', 'otica', 'oculista', 'lente'] },
      { emoji: '🏋️', label: 'Academia', words: ['academia', 'treino', 'ginastica', 'crossfit', 'musculacao', 'pilates'] },
      { emoji: '💇', label: 'Cabelo', words: ['cabelo', 'cabeleireiro', 'cabeleireira', 'barbearia', 'barbeiro', 'salao'] },
      { emoji: '💄', label: 'Beleza', words: ['beleza', 'maquiagem', 'cosmetico', 'estetica', 'unha', 'manicure', 'sobrancelha'] },
      { emoji: '🧴', label: 'Perfume e higiene', words: ['perfume', 'higiene', 'perfumaria'] },
      { emoji: '🛁', label: 'Banho e spa', words: ['banho', 'spa', 'massagem'] },
    ],
  },
  {
    name: 'Família',
    icons: [
      { emoji: '👶', label: 'Filhos', words: ['filho', 'filha', 'bebe', 'crianca', 'fralda', 'nenem'] },
      { emoji: '🧸', label: 'Brinquedos', words: ['brinquedo'] },
      { emoji: '❤️', label: 'Casal', words: ['casal', 'namoro', 'amor', 'esposa', 'marido'] },
      { emoji: '👨‍👩‍👧', label: 'Família', words: ['familia', 'pais', 'mae', 'pai', 'avo'] },
      { emoji: '🐾', label: 'Pets', words: ['pet', 'veterinario', 'animal', 'animais'] },
      { emoji: '🐶', label: 'Cachorro', words: ['cachorro', 'cachorra', 'cao', 'dog'] },
      { emoji: '🐱', label: 'Gato', words: ['gato', 'gata'] },
      { emoji: '🦴', label: 'Ração', words: ['racao', 'petisco'] },
      { emoji: '🐦', label: 'Pássaro', words: ['passaro', 'ave'] },
      { emoji: '🎁', label: 'Presentes', words: ['presente', 'lembranca'] },
      { emoji: '🎂', label: 'Aniversário', words: ['aniversario', 'bolo'] },
      { emoji: '🥳', label: 'Festa', words: ['festa', 'casamento', 'evento', 'comemoracao', 'natal'] },
    ],
  },
  {
    name: 'Estudo e trabalho',
    icons: [
      { emoji: '📚', label: 'Educação', words: ['educacao', 'faculdade', 'estudo', 'formatura', 'universidade'] },
      { emoji: '🏫', label: 'Escola', words: ['escola', 'colegio', 'creche', 'escolar', 'mensalidade'] },
      { emoji: '📖', label: 'Livros', words: ['livro', 'livraria', 'leitura'] },
      { emoji: '✏️', label: 'Papelaria', words: ['papelaria', 'caderno', 'caneta'] },
      { emoji: '🗣️', label: 'Idiomas', words: ['idioma', 'ingles', 'espanhol', 'curso'] },
      { emoji: '💼', label: 'Trabalho', words: ['trabalho', 'empresa', 'negocio', 'escritorio'] },
      { emoji: '💻', label: 'Computador', words: ['computador', 'notebook', 'informatica', 'eletronico', 'tecnologia'] },
      { emoji: '🖨️', label: 'Impressão', words: ['impressao', 'impressora', 'grafica'] },
      { emoji: '🌱', label: 'Rural', words: ['rural', 'sitio', 'fazenda', 'chacara', 'roca'] },
    ],
  },
  {
    name: 'Lazer',
    icons: [
      { emoji: '🎉', label: 'Lazer', words: ['lazer', 'diversao', 'entretenimento'] },
      { emoji: '🎬', label: 'Cinema', words: ['cinema', 'filme'] },
      { emoji: '🎟️', label: 'Shows', words: ['show', 'ingresso', 'teatro'] },
      { emoji: '🎮', label: 'Jogos', words: ['jogo', 'game', 'videogame', 'playstation', 'xbox'] },
      { emoji: '🎲', label: 'Apostas', words: ['aposta', 'bet', 'loteria', 'sorte'] },
      { emoji: '📺', label: 'Assinaturas', words: ['assinatura', 'streaming', 'netflix', 'tv'] },
      { emoji: '🎵', label: 'Música', words: ['musica', 'spotify'] },
      { emoji: '🎸', label: 'Instrumentos', words: ['instrumento', 'violao', 'guitarra'] },
      { emoji: '⚽', label: 'Esporte', words: ['esporte', 'futebol', 'volei', 'bola'] },
      { emoji: '🏆', label: 'Campeonato', words: ['campeonato', 'torneio', 'time'] },
      { emoji: '✈️', label: 'Viagem', words: ['viagem', 'viagens', 'ferias', 'turismo', 'voo'] },
      { emoji: '🧳', label: 'Hotel', words: ['hotel', 'hospedagem', 'pousada', 'airbnb', 'mala'] },
      { emoji: '🏖️', label: 'Praia', words: ['praia', 'passeio'] },
      { emoji: '🏊', label: 'Piscina', words: ['piscina', 'natacao', 'clube'] },
      { emoji: '⛺', label: 'Acampamento', words: ['acampamento', 'camping'] },
      { emoji: '🎣', label: 'Pesca', words: ['pesca', 'pescaria'] },
      { emoji: '📷', label: 'Fotografia', words: ['foto', 'fotografia', 'camera'] },
      { emoji: '🖌️', label: 'Arte e hobby', words: ['arte', 'artesanato', 'hobby', 'hobbie'] },
    ],
  },
  {
    name: 'Compras',
    icons: [
      { emoji: '👚', label: 'Roupas', words: ['vestuario', 'roupa', 'moda', 'uniforme'] },
      { emoji: '👟', label: 'Calçados', words: ['calcado', 'sapato', 'tenis', 'sandalia'] },
      { emoji: '👜', label: 'Bolsas', words: ['bolsa', 'acessorio'] },
      { emoji: '💍', label: 'Joias', words: ['joia', 'semijoia', 'bijuteria', 'alianca'] },
      { emoji: '⌚', label: 'Relógio', words: ['relogio'] },
      { emoji: '🏪', label: 'Loja', words: ['loja', 'lojinha', 'comercio'] },
      { emoji: '🛍️', label: 'Shopping', words: ['shopping', 'sacola', 'shein', 'shopee'] },
      { emoji: '📬', label: 'Compras pela internet', words: ['encomenda', 'online', 'amazon', 'correio'] },
    ],
  },
  {
    name: 'Dinheiro',
    icons: [
      { emoji: '💳', label: 'Cartão', words: ['cartao', 'cartoes', 'credito', 'parcela'] },
      { emoji: '🏦', label: 'Banco', words: ['banco', 'tarifa', 'caixa'] },
      { emoji: '📄', label: 'Impostos', words: ['imposto', 'taxa', 'documento', 'cartorio', 'iptu'] },
      { emoji: '🧾', label: 'Juros e dívidas', words: ['juro', 'divida', 'emprestimo', 'financiamento'] },
      { emoji: '🐷', label: 'Economias', words: ['poupanca', 'reserva', 'economia', 'cofrinho'] },
      { emoji: '📊', label: 'Investimentos', words: ['investimento', 'acoes'] },
      { emoji: '💵', label: 'Dinheiro', words: ['dinheiro', 'saque', 'mesada'] },
      { emoji: '⚖️', label: 'Advogado', words: ['advogado', 'justica', 'multa', 'processo'] },
    ],
  },
  {
    name: 'Fé, doações e outros',
    icons: [
      { emoji: '⛪', label: 'Igreja', words: ['igreja', 'culto', 'missa', 'paroquia'] },
      { emoji: '✝️', label: 'Fé', words: ['fe', 'religiao', 'retiro'] },
      { emoji: '🪙', label: 'Dízimo e oferta', words: ['dizimo', 'oferta'] },
      { emoji: '🤝', label: 'Doações', words: ['doacao', 'doacoes', 'caridade', 'ajuda'] },
      { emoji: '📅', label: 'Mensal', words: ['mensal', 'anual'] },
      { emoji: '⭐', label: 'Favorito', words: ['favorito', 'especial', 'meta', 'sonho'] },
      { emoji: '📦', label: 'Outros', words: ['outro', 'outra', 'diverso', 'geral'] },
      { emoji: '🔖', label: 'Etiqueta', words: [] },
    ],
  },
];

export const CATEGORY_ICONS: CategoryIconOption[] = ICON_GROUPS.flatMap((g) => g.icons);

/** Palavras vagas: só decidem o desenho se o nome não tiver outra mais clara ("Conta de luz" é luz). */
const VAGUE_WORDS = new Set(['casa', 'lar', 'conta', 'compra', 'loja', 'lojinha', 'comercio', 'curso', 'consulta', 'mensalidade', 'evento', 'familia', 'outro', 'outra', 'geral', 'diverso', 'mensal', 'anual', 'especial', 'taxa', 'boleto', 'fatura', 'parcela', 'entrega', 'ajuda', 'clube', 'transporte', 'saude', 'material']);

const EMOJI_BY_WORD = new Map(CATEGORY_ICONS.flatMap((o) => o.words.map((w) => [w, o.emoji] as const)));

/** Palavras do texto, sem acento e no singular quando a lista só tem o singular. */
function knownWords(text: string): string[] {
  return normalizeText(text)
    .split(' ')
    .map((w) => (!EMOJI_BY_WORD.has(w) && w.endsWith('s') ? w.slice(0, -1) : w))
    .filter((w) => EMOJI_BY_WORD.has(w));
}

/** Desenho que combina com o nome da categoria, ou null se nenhuma palavra for reconhecida. */
export function suggestIcon(name: string): string | null {
  const known = knownWords(name);
  const word = known.find((w) => !VAGUE_WORDS.has(w)) ?? known[0];
  return (word && EMOJI_BY_WORD.get(word)) ?? null;
}

/** Grupos com os desenhos cujo nome ou palavras começam com o texto buscado. */
export function searchIcons(query: string): CategoryIconGroup[] {
  const q = normalizeText(query);
  if (!q) return ICON_GROUPS;
  const starts = (text: string) => ` ${normalizeText(text)}`.includes(` ${q}`);
  return ICON_GROUPS.map((g) => ({ ...g, icons: g.icons.filter((o) => starts(o.label) || o.words.some(starts)) })).filter(
    (g) => g.icons.length > 0,
  );
}

/** Emoji que representa a categoria: a escolha da pessoa ou, na falta dela, o nome. */
export function resolveIcon(category: { name: string; icon: string } | undefined): string {
  if (!category) return '🔖';
  const { icon, name } = category;
  if (!icon || icon === GENERIC_ICON) return suggestIcon(name) ?? '🔖';
  if (icon === OLD_SHIRT) return suggestIcon(name) ?? CLOTHES;
  return icon;
}
