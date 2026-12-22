# Como testar cada etapa

Antes de tudo, siga o [GUIA.md](GUIA.md) até o passo 3 (Supabase configurado) e rode o app no computador com `npm run dev`, ou publique na Vercel (passo 4) e teste direto no celular.

Testes automáticos (categorização, relatório, formatação, exportação e sincronização):

```bash
npm install
npm test
```

Resultado esperado: todos os testes passam (70 testes em 6 arquivos).

---

## Etapa A: login e família

1. Abra o app e toque em **Criar conta**. Preencha nome, e-mail e senha.
   - Se a confirmação de e-mail estiver ligada no Supabase, abra o e-mail recebido, toque no link e volte ao app para entrar.
2. Escolha **Criar família** e dê um nome (ex.: "Daniel e Ana").
3. Vá em **Ajustes > Família > Gerar código de convite**. Anote o código de 8 letras.
4. No outro celular (ou numa janela anônima), crie a segunda conta e escolha **Tenho um código**. Digite o código.
5. Confira em **Ajustes > Família** que aparecem os dois nomes.
6. Tente usar o mesmo código numa terceira conta: deve aparecer "Este código já foi usado".

Segurança (RLS): uma terceira conta sem família não vê nenhum gasto nem categoria. O arquivo `supabase/schema.sql` foi testado num Postgres local simulando três usuários: o terceiro não conseguiu ler, lançar gastos nem gerar convites da família.

## Etapa B: lançamentos

1. Toque no **+**. Digite o valor (ex.: `4590` vira R$ 45,90), a descrição e toque em **Salvar gasto**. Deve levar poucos segundos.
2. Confira que data (hoje), quem gastou (você) e categoria vieram preenchidos e podem ser trocados.
3. Toque num gasto da lista para editar. Mude o valor e salve.
4. Toque em **Excluir gasto**: aparece uma confirmação. Confirme e veja o gasto sumir.
5. Em **Histórico**, busque por uma palavra e use os filtros de período, pessoa e categoria.

## Etapa C: categorização

1. Lance "Gasolina posto Shell": a categoria sugerida deve ser **Transporte** antes de salvar.
2. Lance "Uber" (Transporte), "pão e leite" (Mercado) e "dipirona" (Saúde).
3. Lance "xpto qualquer coisa": aparece o aviso "Não reconhecemos" e a lista de categorias para escolher. Escolha uma.
4. Correção memorizada: lance "Padaria do João". O app sugere Mercado. Toque em **Trocar**, escolha **Restaurantes e Delivery** e salve. Lance de novo "padaria do joão 2": agora a sugestão já vem **Restaurantes e Delivery**, marcada como "lembrada". Funciona também no celular da outra pessoa.
5. Em **Ajustes > Categorias**, crie "Filhos", renomeie e arquive. Arquivadas somem do lançamento, mas continuam nos relatórios antigos.

## Etapa D: sincronização e modo offline

1. Abra o app nos dois celulares, na tela Início.
2. Lance um gasto num deles: em poucos segundos ele aparece no outro, sem atualizar a tela.
3. Ative o **modo avião** num celular e lance um gasto. O selo no topo mostra **Offline · 1 pendente** e o gasto aparece com "não sincronizado".
4. Desative o modo avião. Em segundos, o selo volta para **Sincronizado** e o gasto aparece no outro celular **uma única vez**.

Por que não duplica: cada gasto recebe um identificador criado no próprio celular. Reenviar o mesmo gasto só atualiza o registro que já existe. Isso foi testado no banco (reenvio do mesmo gasto deixou 1 registro) e no app (gasto salvo offline foi enviado uma vez ao voltar a conexão).

## Etapa E: relatórios

1. Em **Relatórios**, escolha o período (este mês, mês passado, este ano ou personalizado) e, se quiser, uma pessoa e uma categoria. Toque em **Gerar relatório**.
2. Confira: total e comparação com o período anterior, gráfico e tabela por categoria com valor e %, total por pessoa, 5 maiores gastos, resumo em texto e lista completa.
3. Confira que o total é igual à soma da lista. No **Histórico**, o mesmo período mostra o mesmo total no topo.
4. Toque em **PDF**: no celular abre o menu de compartilhar (WhatsApp, e-mail, Arquivos…). **Baixar PDF** salva o arquivo. Abra e confira.
5. Toque em **CSV** e abra no Google Planilhas ou Excel: colunas separadas e valores com vírgula decimal.

## Contas recorrentes

Antes, rode `supabase/2026-12-contas-recorrentes.sql` no SQL Editor do Supabase.

1. Em **Contas > + Nova**, cadastre "Internet", valor e dia do vencimento. Ela aparece em "A pagar" e entra no **Total previsto** (gastos lançados + contas a pagar), também no Início.
2. Toque em **Paguei**, confira o valor e toque em **Lançar**. A conta vira um gasto comum e o total previsto continua igual (se o valor não mudou).
3. **Desfazer** apaga esse gasto e a conta volta para "A pagar".
4. Se a conta já foi lançada pelo **+**, toque em **Paguei > Já lancei: pular este mês** para não somar duas vezes.
5. Avance um mês com **›**: as contas aparecem de novo.
