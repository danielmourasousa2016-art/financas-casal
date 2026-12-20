/**
 * Dicionário de palavras-chave comuns no Brasil, por categoria.
 * As chaves são os "slugs" fixos das categorias iniciais (continuam valendo se a categoria for renomeada).
 * Escreva as palavras sem acento e em minúsculas. Expressões com mais de uma palavra também funcionam.
 */
export const KEYWORDS: Record<string, string[]> = {
  mercado: [
    'mercado', 'supermercado', 'mercadinho', 'minimercado', 'hipermercado', 'atacadao', 'atacado', 'assai',
    'carrefour', 'pao de acucar', 'extra', 'big', 'sams club', 'makro', 'guanabara', 'zaffari',
    'feira livre', 'sacolao', 'hortifruti', 'hortifrutti', 'quitanda', 'acougue', 'peixaria', 'padaria',
    'pao', 'paes', 'leite', 'ovo', 'ovos', 'arroz', 'feijao', 'cafe po', 'acucar', 'oleo', 'farinha',
    'macarrao', 'carne', 'frango', 'queijo', 'presunto', 'manteiga', 'iogurte', 'frutas', 'fruta', 'verdura',
    'verduras', 'legumes', 'banana', 'tomate', 'batata', 'cebola', 'alho', 'detergente', 'sabao',
    'amaciante', 'papel higienico', 'compras do mes', 'rancho', 'emporio', 'agua mineral', 'galao',
  ],
  restaurantes: [
    'restaurante', 'ifood', 'rappi', 'delivery', 'pizza', 'pizzaria', 'hamburguer', 'hamburgueria',
    'burger', 'lanche', 'lanchonete', 'mcdonalds', 'mc donalds', 'bk', 'burger king', 'subway', 'habibs',
    'outback', 'giraffas', 'spoleto', 'sushi', 'japones', 'temaki', 'churrascaria', 'rodizio', 'esfiha',
    'pastel', 'pastelaria', 'acai', 'sorvete', 'sorveteria', 'cafeteria', 'starbucks', 'cafe',
    'marmita', 'marmitex', 'quentinha', 'prato feito', 'pf', 'self service', 'buffet', 'boteco', 'bar',
    'chopp', 'cerveja bar', 'cachorro quente', 'hot dog', 'coxinha', 'salgado', 'doceria', 'confeitaria',
    'ze delivery', 'aiqfome', 'jantar fora', 'almoco fora',
  ],
  moradia: [
    'aluguel', 'condominio', 'iptu', 'financiamento casa', 'financiamento apartamento', 'prestacao casa',
    'reforma', 'pedreiro', 'eletricista', 'encanador', 'pintor', 'diarista', 'faxina', 'faxineira',
    'material de construcao', 'leroy merlin', 'telhanorte', 'moveis', 'movel', 'sofa', 'colchao',
    'seguro residencial', 'mudanca', 'chaveiro', 'tok stok', 'camicado', 'decoracao',
  ],
  contas: [
    'conta de luz', 'luz', 'energia', 'enel', 'cemig', 'copel', 'celpe', 'coelba', 'light', 'cpfl',
    'equatorial', 'neoenergia', 'conta de agua', 'agua e esgoto', 'sabesp', 'cedae', 'copasa', 'sanepar',
    'embasa', 'compesa', 'gas', 'comgas', 'botijao', 'gas de cozinha', 'internet', 'wifi', 'vivo fibra',
    'claro net', 'net', 'oi fibra', 'telefone', 'celular', 'recarga', 'tim', 'vivo', 'claro', 'oi',
    'conta de telefone', 'boleto',
  ],
  transporte: [
    'uber', '99', '99pop', '99 pop', 'taxi', 'cabify', 'indriver', 'onibus', 'metro', 'trem', 'brt',
    'bilhete unico', 'vale transporte', 'passagem', 'gasolina', 'etanol', 'alcool combustivel', 'diesel',
    'combustivel', 'abastecer', 'abastecimento', 'posto', 'shell', 'ipiranga', 'petrobras', 'br mania',
    'ale combustiveis', 'estacionamento', 'zona azul', 'pedagio', 'sem parar', 'conectcar', 'veloe',
    'mecanico', 'oficina', 'revisao carro', 'troca de oleo', 'pneu', 'pneus', 'borracharia', 'lava rapido',
    'lavagem carro', 'ipva', 'licenciamento', 'multa', 'seguro carro', 'seguro auto', 'detran', 'bicicleta',
    'patinete', 'moto', 'carro', 'aplicativo transporte',
  ],
  saude: [
    'farmacia', 'drogaria', 'drogasil', 'droga raia', 'raia', 'pague menos', 'pacheco', 'panvel',
    'remedio', 'remedios', 'medicamento', 'dipirona', 'paracetamol', 'ibuprofeno', 'antibiotico',
    'amoxicilina', 'dorflex', 'neosaldina', 'vitamina', 'vitaminas', 'consulta', 'medico', 'medica',
    'dentista', 'odontologico', 'exame', 'exames', 'laboratorio', 'hospital', 'clinica', 'pronto socorro',
    'plano de saude', 'unimed', 'amil', 'bradesco saude', 'sulamerica', 'hapvida', 'psicologo', 'psicologa',
    'terapia', 'fisioterapia', 'nutricionista', 'oculos', 'lente de contato', 'vacina', 'academia',
    'smart fit', 'smartfit', 'pilates',
  ],
  educacao: [
    'escola', 'colegio', 'faculdade', 'universidade', 'mensalidade escolar', 'matricula', 'curso',
    'cursinho', 'aula', 'aulas', 'professor', 'professora', 'livro', 'livros', 'livraria', 'apostila',
    'material escolar', 'caderno', 'uniforme escolar', 'ingles', 'idioma', 'udemy', 'alura', 'coursera',
    'pos graduacao', 'mba',
  ],
  lazer: [
    'cinema', 'ingresso', 'ingressos', 'show', 'teatro', 'museu', 'parque', 'viagem', 'hotel', 'pousada',
    'airbnb', 'booking', 'passeio', 'praia', 'clube', 'balada', 'festa', 'boliche', 'karaoke', 'jogo',
    'game', 'steam', 'playstation', 'xbox', 'nintendo', 'futebol', 'estadio', 'ingresso jogo', 'sympla',
    'eventim', 'ingresso rapido', 'zoologico', 'aquario', 'parque de diversoes', 'camping', 'hobby',
  ],
  vestuario: [
    'roupa', 'roupas', 'camisa', 'camiseta', 'calca', 'bermuda', 'short', 'vestido', 'saia', 'blusa',
    'casaco', 'jaqueta', 'sapato', 'sapatos', 'tenis', 'sandalia', 'chinelo', 'havaianas', 'meia', 'meias',
    'cueca', 'calcinha', 'sutia', 'pijama', 'biquini', 'renner', 'riachuelo', 'cea', 'marisa',
    'hering', 'zara', 'shein', 'centauro', 'netshoes', 'costureira', 'lavanderia',
  ],
  assinaturas: [
    'netflix', 'spotify', 'amazon prime', 'prime video', 'disney', 'disney plus', 'hbo', 'globoplay',
    'hbo max', 'deezer', 'youtube premium', 'apple music', 'icloud', 'google one', 'paramount', 'star plus', 'crunchyroll',
    'assinatura', 'mensalidade app', 'chatgpt', 'microsoft 365', 'office 365', 'xbox game pass',
    'playstation plus', 'kindle unlimited', 'audible',
  ],
  pets: [
    'pet', 'pets', 'pet shop', 'petshop', 'petz', 'cobasi', 'petlove', 'racao', 'veterinario', 'veterinaria',
    'vet', 'banho e tosa', 'tosa', 'cachorro', 'gato', 'areia gato', 'areia de gato', 'vermifugo', 'antipulgas',
  ],
  presentes: [
    'presente', 'presentes', 'aniversario', 'lembrancinha', 'cha de bebe', 'cha de panela', 'cha revelacao',
    'casamento', 'amigo secreto', 'amigo oculto', 'dia das maes', 'dia dos pais', 'dia dos namorados',
    'natal', 'flores', 'floricultura', 'buque', 'doacao', 'vaquinha',
  ],
};

/** Ordem de desempate quando duas categorias têm palavras igualmente específicas. */
export const SLUG_PRIORITY = [
  'saude', 'pets', 'assinaturas', 'educacao', 'transporte', 'contas', 'moradia', 'restaurantes',
  'mercado', 'vestuario', 'presentes', 'lazer',
];
