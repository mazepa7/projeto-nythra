# Nythra

Plataforma de fichas de RPG com frontend HTML/CSS/JavaScript e API Express/PostgreSQL.

## Tecnologias e funcionalidades

- HTML5, CSS3 e JavaScript sem framework no frontend.
- Node.js, Express 5 e PostgreSQL no backend; bcrypt para senhas, JWT para sessões e Nodemailer para confirmação de e-mail.
- Cadastro, login, confirmação de e-mail e fichas pessoais de Ordem Paranormal.
- Campanhas do mestre, sessões, mapas, notas, combates e vínculos de jogadores.
- Salvamento automático da ficha com rascunho local para recuperação quando a sincronização falha.

O inventário da ficha ainda é um estado vazio de interface. Outros sistemas de RPG também não estão implementados.

## Estrutura

```text
assets/                 Identidade visual e imagens
pages/                  Páginas HTML
scripts/                API do navegador e lógica das páginas
scripts/systems/        Regras e rolagens por sistema de RPG
styles/                 Estilos globais, componentes e páginas
server/config/          Validação de ambiente e CORS
server/middleware/      Autenticação, rate limit e erros HTTP
server/migrations/      Migrações SQL versionadas
server/tests/            Testes de API e interface
server/server.js         Rotas e inicialização da API
```

## Estado atual

- Contas e fichas pessoais persistidas no PostgreSQL, com senha protegida por bcrypt e autenticação JWT.
- Campanhas, sessões, mapas, notas e combates persistidos por conta no banco.
- O mestre vincula uma conta existente pelo ID exibido na página Campanhas; apenas contas com e-mail confirmado podem ser adicionadas. O vínculo é único por campanha e pode ser removido pelo mestre.
- Jogadores veem as campanhas às quais estão vinculados na lista. O escudo, as preparações e as notas continuam exclusivos do mestre. O vínculo da conta não compartilha automaticamente as fichas pessoais do jogador.
- Confirmação de e-mail por código de seis dígitos, hash no banco, validade de dez minutos e uso único. Login e rotas autenticadas exigem confirmação, inclusive para tokens antigos.
- Reenvio de confirmação com e-mail e senha na página de login, intervalo mínimo de um minuto e limite de tentativas por IP.

## Executar localmente

Use Node.js 22 ou superior e PostgreSQL com suporte a `gen_random_uuid()` (PostgreSQL 13 ou superior).

```bash
cd server
npm ci
cp .env.example .env
```

Preencha `DB_*`, `JWT_SECRET` (segredo aleatório com pelo menos 32 caracteres), `FRONTEND_URL` e as variáveis SMTP no `.env`. `NODE_ENV` aceita `development`, `test` ou `production`. `FRONTEND_URL` deve conter a origem do frontend; para mais de uma origem, separe as URLs por vírgula. Em produção use HTTPS. Não publique o `.env`.

Execute no diretório `server`:

```bash
npm run migrate
npm start
```

O comando aplica em ordem as migrações SQL ainda não registradas na tabela `nythra_schema_migrations`. A migração inicial cria as tabelas necessárias em um banco vazio ou acrescenta estruturas compatíveis a um banco existente. Preserva os dados e o tipo de ID de contas existentes (UUID ou inteiro). Não cria o banco PostgreSQL em si; ele deve existir conforme `DB_NAME`.

Abra a raiz do projeto com Live Server ou outro servidor HTTP. Em desenvolvimento local o frontend usa a API em `http://localhost:3000`. Em produção, o padrão é a mesma origem do frontend; se a API estiver em outro domínio, defina `window.NYTHRA_API_URL` antes de carregar `scripts/api.js` e inclua a origem do frontend em `FRONTEND_URL`. O CORS não aceita origens arbitrárias.

O servidor valida as variáveis obrigatórias antes de abrir a porta. O arquivo `server/.env.example` contém somente valores ilustrativos; substitua-os antes de executar o serviço.

### API disponível

- `POST /api/users`, `POST /api/login`, `GET /api/me`
- `POST /api/email/verify`, `POST /api/email/resend`
- `GET`, `POST /api/sheets`; `GET`, `PUT`, `DELETE /api/sheets/:id`
- `GET`, `POST /api/campaigns`; `GET`, `PUT /api/campaigns/:campaignId`
- `POST /api/campaigns/:campaignId/players`; `DELETE /api/campaigns/:campaignId/players/:userId`
- `GET /api/test` verifica a conexão com o banco.

As chamadas do navegador usam JWT no cabeçalho Authorization armazenado no LocalStorage. A migração para cookies HttpOnly ainda não foi aplicada; ela exige uma mudança coordenada de login, logout, CORS e proteção contra CSRF.

### Envio de e-mail

Para desenvolvimento, use um servidor SMTP de testes como Mailpit em `localhost:1025`, sem usuário e senha; confira as mensagens na interface desse servidor. Para envio real, informe host, porta, usuário, senha e remetente autorizado pelo seu provedor. `SMTP_SECURE=true` corresponde a TLS direto (normalmente porta 465); porta 587 usa STARTTLS.

Se o SMTP falhar no cadastro, a conta é mantida pendente e a tela informa que é necessário reenviar. Nenhum token de confirmação é devolvido pela API ou registrado em logs.

**Contas já existentes também precisam confirmar o e-mail:** na página de login, preencha e-mail e senha e clique em **Reenviar confirmação de e-mail**. Configure o SMTP antes de aplicar a atualização em um ambiente em uso.

### Campanhas que estavam no navegador

Após entrar, abra Campanhas e use **Importar campanhas deste navegador**. A ação associa as campanhas locais à conta atual e mantém a cópia original no navegador. Sessões, notas, mapas e combates são preservados; os antigos jogadores anotados manualmente precisam ser vinculados novamente pelo ID real. Importações concluídas são registradas por conta nesse navegador para evitar repetir a mesma campanha ao clicar novamente. Não há sincronização automática entre os dados antigos e os dados do servidor.

## Testar o fluxo completo

1. Cadastre duas contas com caixas de e-mail acessíveis. Confira que o login fica bloqueado antes da confirmação.
2. Abra cada e-mail e informe o código de seis dígitos na tela de confirmação. Tente reutilizar o código: ele deve ser recusado.
3. Entre nas duas contas usando navegadores ou perfis separados. Na conta do jogador, copie o ID mostrado em Campanhas.
4. Na conta do mestre, crie/abra uma campanha e use **Vincular jogador** com esse ID. Uma segunda tentativa com o mesmo ID deve ser recusada.
5. Atualize Campanhas na conta do jogador: o vínculo deve aparecer. O jogador não pode abrir ou alterar o escudo do mestre pela API.
6. Recarregue o escudo e confirme a persistência. Remova o jogador e confira que a campanha desaparece da lista dele após atualizar.
7. Crie uma sessão e altere notas, mapas e combate. Confira a indicação de salvamento e recarregue a página.

```bash
cd server
npm test
```

Os testes usam PostgreSQL embarcado via PGlite e DOM via jsdom, sem precisar do banco de desenvolvimento. Exercitam migração repetível, cadastro, confirmação por código, expiração, reenvio, falha de SMTP, permissões e persistência de sessões na interface. O transporte SMTP é simulado; a entrega real de mensagens e o layout visual precisam ser conferidos no ambiente configurado.

## Limites desta etapa

O acesso do jogador ainda se resume à listagem do vínculo: não há portal compartilhado de campanha ou compartilhamento de fichas. Mapas são armazenados como imagens em JSON, com limite de 12 MB por requisição. Edições simultâneas do escudo em duas abas usam a última gravação, sem resolução de conflitos. A importação local depende do registro do navegador e não é uma migração global de dados.

## Planejado

- Suporte modular a outros sistemas de RPG, sem misturar regras entre eles.
- Portal de campanha compartilhado e acesso controlado às fichas dos jogadores.
- Autenticação por cookie HttpOnly com proteção CSRF, após uma migração coordenada do frontend e da API.
- Inventário e demais áreas de ficha que hoje aparecem como estados vazios.
