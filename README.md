# GranaClara

Um painel simples para acompanhar receitas e despesas, com foco em clareza e privacidade. Feito com Next.js, React e TypeScript em modo strict.

> Status: MVP com cadastro público e dados financeiros isolados por conta. Ainda não inclui recuperação de senha, verificação de e-mail, edição de lançamentos ou integração bancária.

## Funcionalidades

- Resumo de entradas, saídas e saldo conforme os filtros ativos.
- Cadastro de receitas e despesas com validação.
- Busca por descrição e filtros por tipo, categoria e mês.
- Lista cronológica e exclusão de lançamentos.
- Persistência em MariaDB/TiDB por conexão server-side.
- Cadastro público com usuário e senha, sessão criptografada e transações isoladas por conta.
- Limite persistente de tentativas de login e cadastro por endereço de rede.
- Cotação de compra e venda do dólar e do euro via AwesomeAPI, com estados de carregamento, erro e nova tentativa.
- Layout responsivo e testes de lógica, armazenamento e formulário.

## Tecnologias

- Next.js e React
- TypeScript com `strict: true`
- MariaDB com `mysql2`
- Tailwind CSS
- Vitest e Testing Library

## Como executar

Requer Node.js 20.19+, 22.12+ ou 24+, e npm.

### Banco local com XAMPP

1. Instale o XAMPP, se necessário, e no XAMPP Control Panel inicie **MySQL**.
2. Abra o phpMyAdmin ou DBeaver e execute `database/schema.sql`. Em uma instalação existente, o script de migração abaixo também adiciona a coluna `user_id` e preserva os lançamentos antigos.
3. Copie `.env.example` para `.env.local` na raiz do projeto. Ajuste `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` e `DB_NAME`; configure `AUTH_SESSION_PASSWORD` com pelo menos 32 caracteres.
4. Para uma instalação existente com lançamentos, configure temporariamente `APP_USERNAME` e `APP_PASSWORD` (mínimo de 16 caracteres) para a conta que será proprietária desses registros. Instale as dependências e rode a migração:

```bash
npm install
npm run db:migrate:multi-user
```

Guarde a senha da conta inicial em um gerenciador de senhas e remova `APP_USERNAME` e `APP_PASSWORD` do ambiente depois da migração. A migração atribui os lançamentos sem proprietário à conta inicial; se essa conta já existir, a senha atual é preservada.

5. Inicie o Next.js:

```bash
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000).

O servidor Next.js acessa o banco; as credenciais ficam apenas em `.env.local`. A conexão usa TLS. O cadastro é aberto: cada pessoa escolhe um nome de usuário e senha e recebe um espaço privado. Lançamentos legados que ainda estejam no `localStorage` do navegador são importados para a conta autenticada na primeira abertura.

Gere uma chave aleatória para `AUTH_SESSION_PASSWORD` com:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Use uma senha longa e exclusiva na conta inicial. Não publique `.env.local` nem compartilhe credenciais. Não há recuperação de senha nem verificação de e-mail nesta versão; os usuários precisam guardar suas senhas.

## Testes e build

```bash
npm test
npm run lint
npm run build
```

## Deploy

Importe o repositório na [Vercel](https://vercel.com/) e mantenha o comando de build padrão (`next build`). Configure no painel da hospedagem `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `AUTH_SESSION_PASSWORD` e `ENABLE_PRODUCTION_DATABASE_API=true`. Nunca use o prefixo `NEXT_PUBLIC` nessas variáveis. `APP_USERNAME` e `APP_PASSWORD` são somente para a migração inicial e não devem ficar configuradas no runtime.

Antes da publicação, rotacione a senha do banco que foi compartilhada durante a configuração e atualize `DB_PASSWORD` localmente e na hospedagem. Restrinja o acesso de rede ao banco. Use uma conta SQL de runtime com apenas `SELECT`, `INSERT`, `UPDATE` e `DELETE` nas tabelas `users`, `transactions`, `auth_login_attempts` e `auth_registration_attempts`; execute a migração com uma conta administrativa separada.

Configure o proxy para sobrescrever `X-Real-IP` com o endereço real do cliente e não permita tráfego direto que possibilite falsificar esse cabeçalho. O banco bloqueia após cinco falhas de login por 15 minutos e limita cadastros por endereço; configure também rate limiting/WAF para `POST /api/auth/login` e `POST /api/auth/register`. Habilite a API em produção somente após migrar o banco e validar login, cadastro e isolamento. Para revogar as sessões existentes, gere um novo `AUTH_SESSION_PASSWORD`.

## O que pratiquei com TypeScript

- Modelagem de domínio com interfaces e unions para transações, categorias e filtros.
- Props e estados tipados em componentes React.
- Tratamento de dados externos, do banco e dos dados legados de `localStorage` como dados não confiáveis.
- Regras de cálculo e filtro em funções puras.
- Testes de comportamento e validação sem recorrer a `any`.

## Privacidade

As transações ficam no banco configurado e cada consulta, inclusão, importação ou exclusão é vinculada à conta autenticada. Na primeira abertura, lançamentos antigos do `localStorage` são importados para essa conta. A cotação é carregada de uma API pública de terceiros; nenhum dado financeiro pessoal é enviado nessa solicitação.
