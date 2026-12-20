# Guia passo a passo (para quem não é programador)

Tempo estimado: 30 a 40 minutos, uma única vez. Tudo usa planos gratuitos.

Você vai precisar de:
- um computador com navegador;
- um e-mail;
- uma conta no GitHub (onde o código fica guardado);
- os dois celulares.

---

## 1. Criar o projeto no Supabase (banco de dados e login)

1. Acesse **https://supabase.com** e clique em **Start your project**. Entre com sua conta do GitHub (mais fácil) ou com e-mail.
2. Clique em **New project**.
   - **Name:** `financas-casal`
   - **Database Password:** clique em **Generate a password** e guarde essa senha num lugar seguro (não será usada no app).
   - **Region:** escolha **South America (São Paulo)**.
   - Plano **Free**.
3. Clique em **Create new project** e espere 1 a 2 minutos até o projeto ficar pronto.

## 2. Criar as tabelas (copiar e colar um arquivo)

1. No menu da esquerda do Supabase, clique em **SQL Editor**.
2. Clique em **New query** (ou no **+**).
3. Abra o arquivo `supabase/schema.sql` deste projeto, selecione **todo** o conteúdo e copie.
4. Cole no editor do Supabase e clique em **Run** (ou Ctrl+Enter).
5. Deve aparecer **Success. No rows returned**. Pronto: as tabelas, as regras de segurança e o tempo real foram criados.
   - Se rodar de novo por engano, não tem problema: o arquivo não apaga nada.

## 3. Ajustar o login e pegar as chaves

### 3.1 Confirmação de e-mail
Em **Authentication > Sign In / Providers > Email**, há a opção **Confirm email**.
- **Ligada (padrão):** ao criar a conta, cada um recebe um e-mail e precisa clicar no link antes de entrar. Mais seguro.
- **Desligada:** entra direto depois de criar a conta. Mais simples para um casal.

Qualquer uma funciona. Se deixar ligada, faça também o passo 5.2 depois de publicar.

### 3.2 Chaves do app
1. Vá em **Project Settings** (engrenagem) **> API Keys** (em alguns painéis, **Data API** ou **API**).
2. Copie e guarde:
   - a **Project URL** (algo como `https://abcdxyz.supabase.co`). Ela também aparece em **Project Settings > Data API** ou no botão **Connect** no topo;
   - a chave pública: **publishable key** (começa com `sb_publishable_`) ou, nos projetos antigos, a **anon public** key.
3. **Nunca** copie a chave **secret** / **service_role**. Ela não deve ir para o app.

A chave pública pode ficar no app: quem protege os dados são as regras de segurança (RLS) criadas no passo 2. Só membros da família leem ou alteram os gastos.

## 4. Publicar o app na Vercel (de graça)

1. O código está no repositório privado `financas-casal` no seu GitHub.
2. Acesse **https://vercel.com**, clique em **Sign Up** e entre com o **GitHub**. Escolha o plano **Hobby** (grátis).
3. Clique em **Add New… > Project**, encontre `financas-casal` e clique em **Import**.
   - Se o repositório não aparecer, clique em **Adjust GitHub App Permissions** e libere o acesso a ele.
4. Em **Framework Preset**, deixe **Vite** (detectado sozinho).
5. Abra **Environment Variables** e adicione duas:
   | Name | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | a Project URL do passo 3.2 |
   | `VITE_SUPABASE_ANON_KEY` | a chave publishable/anon do passo 3.2 |
6. Clique em **Deploy** e espere cerca de 1 minuto.
7. Ao terminar, a Vercel mostra o endereço do app, por exemplo `https://financas-casal.vercel.app`. Guarde esse endereço.

Toda vez que o código for atualizado no GitHub, a Vercel publica a nova versão sozinha. O app nos celulares se atualiza na próxima vez que for aberto.

## 5. Ligar o endereço do app ao Supabase

1. No Supabase, vá em **Authentication > URL Configuration**.
2. Em **Site URL**, coloque o endereço da Vercel (ex.: `https://financas-casal.vercel.app`) e clique em **Save**.
3. Em **Redirect URLs**, clique em **Add URL** e adicione `https://financas-casal.vercel.app/**`. Use o seu endereço.

Isso faz os links de confirmação de e-mail e de "Esqueci minha senha" abrirem o app.

## 6. Instalar nos celulares

### iPhone (precisa ser o Safari)
1. Abra o **Safari** e acesse o endereço do app.
2. Toque no botão **Compartilhar** (quadrado com seta para cima).
3. Role e toque em **Adicionar à Tela de Início**, depois em **Adicionar**.
4. Abra pelo ícone **Finanças** na tela inicial. Ele abre em tela cheia, como um aplicativo.

### Android (Chrome)
1. Abra o **Chrome** e acesse o endereço do app.
2. Toque no menu **⋮** (três pontinhos) e em **Instalar app** (ou **Adicionar à tela inicial**).
3. Confirme. O ícone **Finanças** aparece junto dos outros aplicativos.

## 7. Primeiro uso

1. **No seu celular:** abra o app, toque em **Criar conta**, depois em **Criar família**.
2. Vá em **Ajustes > Família > Gerar código de convite** e toque em **Enviar código** (WhatsApp, por exemplo).
3. **No celular da sua esposa:** instalar o app, **Criar conta**, **Tenho um código**, digitar o código.
4. Pronto. Lancem um gasto em um celular e vejam aparecer no outro em poucos segundos.

---

## Dúvidas comuns

**O app funciona sem internet?**
Sim, depois de ter sido aberto uma vez com internet. Os gastos lançados offline ficam marcados como "não sincronizado" e são enviados sozinhos quando a conexão volta.

**O plano gratuito é suficiente?**
Sim, com folga para um casal. Atenção: o Supabase **pausa projetos gratuitos que ficam cerca de 7 dias sem uso**. Usando o app no dia a dia, isso não acontece. Se acontecer, entre em supabase.com, abra o projeto e clique em **Restore project**. Os dados continuam lá.

**Esqueci a senha.**
Na tela de entrada, toque em **Esqueci minha senha**. Chega um e-mail com o link para criar uma nova senha (requer o passo 5).

**O código de convite expirou.**
Os códigos valem 7 dias e só podem ser usados uma vez. Gere outro em **Ajustes > Família**.

**Aparece "O app ainda não foi configurado".**
As variáveis do passo 4.5 estão faltando ou com erro de digitação. Na Vercel, vá em **Settings > Environment Variables**, corrija e depois em **Deployments > ⋯ > Redeploy**.

**Quero rodar no computador (para desenvolvedores).**
```bash
npm install
cp .env.example .env.local   # preencha com a URL e a chave pública
npm run dev                  # abre em http://localhost:5173
npm test                     # testes automáticos
npm run build                # versão de produção em dist/
```
