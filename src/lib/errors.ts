/** Traduz erros do Supabase e do navegador para mensagens claras em português. */
export function friendlyError(error: unknown): string {
  const raw =
    typeof error === 'string'
      ? error
      : error && typeof error === 'object' && 'message' in error
        ? String((error as { message: unknown }).message)
        : '';
  const msg = raw.toLowerCase();

  const known: [string, string][] = [
    ['invalid login credentials', 'E-mail ou senha incorretos.'],
    ['email not confirmed', 'Confirme seu e-mail antes de entrar. Procure a mensagem do Supabase na sua caixa de entrada (e no spam).'],
    ['user already registered', 'Já existe uma conta com este e-mail. Use "Entrar".'],
    ['password should be at least', 'A senha precisa ter pelo menos 6 caracteres.'],
    ['unable to validate email address', 'E-mail inválido. Confira se foi digitado corretamente.'],
    ['email rate limit exceeded', 'Muitas tentativas de envio de e-mail. Aguarde alguns minutos e tente de novo.'],
    ['rate limit', 'Muitas tentativas seguidas. Aguarde um pouco e tente de novo.'],
    ['nao_autenticado', 'Sua sessão expirou. Entre novamente.'],
    ['ja_tem_familia', 'Você já faz parte de uma família.'],
    ['sem_familia', 'Você ainda não faz parte de uma família.'],
    ['codigo_invalido', 'Código de convite não encontrado. Confira as letras e números.'],
    ['codigo_usado', 'Este código já foi usado. Peça um novo código para quem criou a família.'],
    ['codigo_expirado', 'Este código expirou. Peça um novo código para quem criou a família.'],
    ['categories_name_uq', 'Já existe uma categoria com esse nome.'],
    ['duplicate key', 'Esse registro já existe.'],
    ['row-level security', 'Você não tem permissão para isso. Saia e entre novamente.'],
    ['failed to fetch', 'Sem conexão com a internet. Tente de novo quando a conexão voltar.'],
    ['network', 'Sem conexão com a internet. Tente de novo quando a conexão voltar.'],
    ['jwt expired', 'Sua sessão expirou. Entre novamente.'],
  ];
  for (const [needle, text] of known) {
    if (msg.includes(needle)) return text;
  }
  return raw ? `Algo deu errado: ${raw}` : 'Algo deu errado. Tente novamente.';
}
