# Pagamentos do banco (Open Finance)

O app busca os pagamentos da sua conta pela Pluggy e mostra em **Ajustes > Pagamentos do banco**. Nada vira gasto sem você confirmar.

## Configurar (uma vez, de preferência no computador)
1. **Tabela:** no Supabase, abra **SQL Editor**, cole `supabase/2026-12-open-finance.sql` e clique em **Run**.
2. **Chave:** no Pluggy Passport, abra **Acesso via API**, crie uma equipe pessoal, escolha os bancos e clique em **Criar acesso**. O Client Secret aparece uma única vez. Em **Conexões na API**, copie o `itemId` de cada banco.
3. **Segredos:** no Supabase, em **Edge Functions > Secrets**, crie:
   - `PLUGGY_CLIENT_ID`
   - `PLUGGY_CLIENT_SECRET`
   - `PLUGGY_ITEM_IDS`: um ou mais itemId, separados por vírgula
   - `PLUGGY_OWNER_EMAIL`: o e-mail que a pessoa dona das contas usa para entrar no app
4. **Função:** em **Edge Functions > Deploy a new function > Via Editor**, use o nome `pluggy-sync`, cole `supabase/functions/pluggy-sync/index.ts` e clique em **Deploy function**.

Nunca coloque essas chaves na Vercel, no GitHub ou em mensagens.

## Como funciona
- A primeira busca traz os últimos 7 dias. Depois, o app busca sozinho ao abrir, no máximo a cada 6 horas.
- Só a pessoa dona da conta vê a lista. O que ela lançar aparece para os dois.
- Transferências entre contas próprias e pagamentos de fatura ficam separados.
- Entradas de dinheiro e compras no cartão de crédito ainda não são importadas.
- Uma pessoa por instalação: a segunda conta (outro CPF) exige uma próxima versão.

## Nome de quem recebeu

O app usa o nome que o banco envia. Quando vem só o CNPJ, a função consulta o nome público da empresa na BrasilAPI (envia apenas o CNPJ). CPF nunca é enviado, então Pix para pessoas pode ficar sem nome.
