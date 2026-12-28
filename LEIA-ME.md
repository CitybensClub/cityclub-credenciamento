# CityClub Credenciamento: passo a passo para publicar

Você vai usar quatro contas, todas em nome da CityClub: **GitHub** (guarda o código), **Supabase** (banco, login e arquivos), **Resend** (e-mails) e **Netlify** (site no ar).
Mantenha o Base44 funcionando até terminar o passo 7.

## 1. Supabase
1. Crie um projeto em supabase.com, região **São Paulo**. Guarde a senha do banco.
2. Abra **SQL Editor**, cole todo o conteúdo de `supabase/01_banco.sql` e clique em **Run** (uma vez só).
3. Em **Authentication > Sign In / Providers**, desligue a opção que permite novos cadastros. Os acessos são criados pelo painel.
4. Copie a URL do projeto, a chave pública, a chave secreta e a conexão **Transaction pooler** (botão Connect).

## 2. Resend
1. Crie a conta e adicione o domínio `citybensclub.com.br`.
2. Peça a quem cuida do DNS para incluir os registros mostrados na tela. Sem isso os e-mails não saem.
3. Crie uma API Key.

## 3. GitHub
Crie um repositório **privado** e envie os arquivos desta pasta.

## 4. Netlify
1. **Add new project > Import from GitHub** e escolha o repositório. A configuração já está em `netlify.toml`.
2. Cadastre as variáveis listadas em `.env.example`. Em `SITE_URL`, use o endereço do site. Em `APP_SECRET`, um texto aleatório de 40 letras ou mais.
3. Publique. Sempre que mudar uma variável, publique de novo.

## 5. Primeiro acesso
Abra `/entrar`, clique em **Primeiro acesso ou esqueci a senha** e use `credenciamento@citybensclub.com.br`, que já é MASTER. Os outros acessos são criados em **Operadores**.

## 6. Domínio
Em Netlify, **Domain management**, adicione por exemplo `credenciamento.citybensclub.com.br` e inclua o registro DNS indicado. Depois atualize `SITE_URL` e publique de novo.

## 7. Teste antes de trocar
- [ ] Enviar um credenciamento com um PDF e receber o protocolo por e-mail
- [ ] Entrar como MASTER, mudar um status e baixar o ZIP
- [ ] Solicitar um documento e responder por `/consulta`
- [ ] Entrar com um coordenador e confirmar que ele só vê os dele
- [ ] Ativar a verificação em duas etapas
- [ ] Após uma hora, ver em Configurações a data da última verificação dos alertas

Só então divulgue o endereço novo e desative o formulário do Base44.

## Segurança
A chave secreta do Supabase, a senha do banco, a chave do Resend e o `APP_SECRET` ficam somente na Netlify. Não envie por e-mail, WhatsApp ou chat.

## Para quem for mexer no código
`npm install`, copie `.env.example` para `.env`, `npm run dev`. Regras de permissão em `src/server`, telas em `src/routes`, cores em `src/index.css`, logo em `public/logo.png`.
As tabelas ficam no esquema `app`, com RLS ligado e sem políticas: só o servidor acessa. Os alertas rodam em `netlify/functions/alertas.mts`, de hora em hora.
