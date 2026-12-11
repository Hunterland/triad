# 🚀 TRIAD API

API backend do sistema **TRIAD — Gestão de Eventos**, voltada à administração e operação de eventos competitivos de dança, incluindo inscrições, categorias, brackets, batalhas, rounds e julgamento.

Construída com **NestJS, Prisma ORM e PostgreSQL**, a API adota uma arquitetura modular, validação centralizada, autenticação JWT, controle de acesso por papéis e autorização contextual por evento.

O objetivo é oferecer uma base segura e consistente para a operação de competições de Breaking e outras modalidades de dança.

---

## 🎯 Objetivo

A TRIAD API centraliza as operações administrativas e operacionais de um evento competitivo, incluindo:

- autenticação e gestão de usuários;
- administração de eventos;
- gestão de atletas, crews e staff;
- categorias e inscrições;
- aprovação e cancelamento de participantes;
- geração e visualização de brackets;
- controle de batalhas e rounds;
- cadastro e atribuição de juízes;
- configuração versionada de critérios de julgamento;
- scorecards por juiz e round;
- registro, edição e submissão de notas TRIAD;
- controle de acesso conforme o papel do usuário e seu vínculo com cada evento.

---

## 🧱 Stack principal

- [NestJS](https://nestjs.com/) — framework backend;
- [Prisma ORM](https://www.prisma.io/) — ORM e acesso ao banco;
- PostgreSQL — banco de dados relacional;
- Swagger / OpenAPI — documentação e testes manuais;
- `class-validator` — validação de DTOs;
- `class-transformer` — transformação de dados;
- JWT — autenticação;
- Guards e decorators — autenticação e autorização;
- Prisma Migrations — versionamento do banco.

---

## 🗂️ Estrutura do projeto

```text
src/
├── auth/
│   ├── interfaces/
│   ├── decorators/
│   ├── guards/
│   └── strategies/
├── athletes/
├── authorization/
│   ├── event-permission.decorator.ts
│   ├── event-permission.guard.ts
│   ├── event-authorization.service.ts
│   └── event-resource-resolver.service.ts
├── brackets/
│   └── dto/
├── categories/
├── common/
├── crews/
├── event-participants/
├── events/
├── judging/
│   └── dto/
├── prisma/
├── staff/
├── users/
├── app.module.ts
└── main.ts
```

A estrutura representa os principais módulos e componentes da aplicação. Arquivos auxiliares e subpastas podem variar conforme a evolução do projeto.

---

## 🧩 Organização por módulo

| Módulo | Responsabilidade |
|---|---|
| `auth` | Registro, login, JWT, estratégias e guards de autenticação |
| `authorization` | Autorização contextual, permissões por evento e resolução de recursos |
| `users` | Gestão de usuários |
| `events` | Gestão de eventos e seus dados |
| `staff` | Staff members e vínculos operacionais com eventos |
| `categories` | Categorias vinculadas a eventos |
| `athletes` | Cadastro e gestão de atletas |
| `crews` | Cadastro de crews e membros |
| `event-participants` | Inscrições de atletas em categorias |
| `brackets` | Geração de chaves, batalhas, competidores e rounds |
| `judging` | Atribuições, configurações, critérios e scorecards |
| `prisma` | Integração com Prisma Client e banco de dados |

---

# 🔐 Autenticação e autorização

A API utiliza JWT para autenticação e uma estrutura de autorização composta por duas camadas:

1. **RBAC — Role-Based Access Control:** controla quais grupos de usuários podem acessar determinadas operações.
2. **Autorização contextual por evento:** verifica se o usuário possui vínculo ativo e permissão suficiente para executar uma operação dentro de um evento específico.

Essa separação evita que possuir um papel global, como `ORGANIZER`, seja suficiente para administrar qualquer evento.

## Autenticação

Funcionalidades:

- registro de usuário;
- login com e-mail e senha;
- emissão de JWT;
- autenticação de rotas protegidas por Bearer Token;
- identificação do usuário autenticado;
- validação dos papéis globais associados à conta.

Papéis globais disponíveis:

```text
ADMIN
ORGANIZER
JUDGE
STAFF
ATHLETE
```

## Memberships por evento

O vínculo entre um usuário e um evento é representado por `EventMembership`.

Papéis contextuais:

```text
ORGANIZER
JUDGE
STAFF
ATHLETE
```

Status do vínculo:

```text
ACTIVE
SUSPENDED
REVOKED
```

O organizador possui níveis adicionais:

```text
OWNER
COLLABORATOR
```

O nível de organizador é representado por `OrganizerLevel`.

### Regras gerais

- Um usuário pode participar de diferentes eventos.
- O papel contextual é definido individualmente para cada evento.
- Apenas memberships ativas são consideradas na autorização.
- Um usuário sem membership válida não recebe permissões operacionais naquele evento.
- O organizador `OWNER` possui permissões administrativas mais amplas.
- O organizador `COLLABORATOR` possui um conjunto reduzido de permissões.
- O `ADMIN` global possui acesso administrativo privilegiado, conforme as regras implementadas na camada de autorização.
- O registro público de uma conta não deve conceder automaticamente privilégios administrativos ou acesso a eventos.

A tabela `event_memberships` possui restrição de unicidade para a combinação de usuário e evento e uma regra de integridade para evitar múltiplos organizadores principais ativos no mesmo evento.

## Permissões por evento

As permissões são centralizadas em `EventPermission`.

Principais grupos:

| Grupo | Permissões |
|---|---|
| Evento | `EVENT_READ`, `EVENT_UPDATE`, `EVENT_PUBLISH`, `EVENT_CLOSE` |
| Categorias | `CATEGORY_MANAGE` |
| Inscrições | `REGISTRATION_READ`, `REGISTRATION_MANAGE` |
| Atletas | `ATHLETE_READ`, `ATHLETE_MANAGE` |
| Crews | `CREW_READ`, `CREW_MANAGE` |
| Membros | `MEMBER_INVITE`, `MEMBER_READ`, `MEMBER_MANAGE`, `OWNER_TRANSFER` |
| Staff | `STAFF_READ`, `STAFF_MANAGE` |
| Juízes | `JUDGE_ASSIGN` |
| Julgamento | `JUDGING_CONFIGURE` |
| Brackets | `BRACKET_READ`, `BRACKET_MANAGE` |
| Scorecards | `SCORECARD_READ`, `SCORECARD_SUBMIT`, `SCORECARD_REOPEN` |
| Resultados | `RESULT_READ` |

A matriz de permissões é definida no serviço de autorização, considerando o papel contextual e, quando aplicável, o nível do organizador.

## Guards e resolução de recursos

A autorização contextual utiliza componentes específicos:

- `EventPermissionGuard`: verifica as permissões exigidas pela rota;
- `EventAuthorizationService`: resolve a membership e as permissões do usuário;
- `EventResourceResolverService`: identifica o evento ao qual um recurso pertence;
- `RequireEventPermissions`: decorator para declarar permissões exigidas;
- `RequireEventResource`: decorator para indicar o recurso utilizado na resolução do contexto.

Exemplo conceitual:

```ts
@Roles(RoleName.ADMIN, RoleName.ORGANIZER)
@RequireEventPermissions(EventPermission.BRACKET_MANAGE)
@RequireEventResource('categoryId')
```

Nesse exemplo, o acesso exige um papel global permitido e a permissão contextual `BRACKET_MANAGE` no evento ao qual a categoria pertence.

A resolução contextual permite proteger rotas que recebem identificadores de recursos como:

```text
eventId
categoryId
participantId
assignmentId
configurationId
criterionId
eventStaffId
battleId
roundId
scorecardId
```

Quando a rota informa simultaneamente um recurso e um `eventId`, a camada de autorização também verifica a coerência entre eles.

**Importante:** a implementação dessa camada está em evolução e passa por auditoria dos controllers, serviços e fluxos de acesso. A presença dos decorators e guards não significa que todas as rotas já foram auditadas ou que todos os cenários de autorização foram testados.

---

# 👤 Usuários

Funcionalidades implementadas:

- listar usuários;
- buscar usuário por ID;
- atualizar usuário;
- desativar usuário logicamente.

A gestão de usuários deve respeitar as restrições de acesso definidas para cada operação.

---

# 📅 Eventos

Funcionalidades:

- criar evento;
- listar eventos;
- buscar evento por ID;
- atualizar evento;
- desativar evento.

A listagem e as operações contextuais devem considerar os vínculos e as permissões do usuário autenticado.

---

# 🎧 Staff Members

O módulo `staff` gerencia o cadastro de profissionais que podem atuar na operação dos eventos.

Funcionalidades:

- criar membro de staff;
- listar membros;
- buscar membro por ID;
- atualizar cadastro;
- desativar membro logicamente.

Papéis operacionais disponíveis:

```text
JUDGE
MC
DJ
ORGANIZER
STAFF_SUPPORT
```

Um `StaffMember` representa o cadastro operacional da pessoa. Seu vínculo com um evento é tratado separadamente por `EventStaff`.

---

# 🔗 Event Staff

O modelo `EventStaff` representa a participação de um membro de staff em um evento.

Funcionalidades:

- vincular um `StaffMember` a um evento;
- definir papel operacional;
- informar área, ordem e liderança, quando aplicável;
- listar staff de um evento;
- buscar vínculo específico;
- atualizar vínculo;
- desativar vínculo logicamente.

Para atuar como juiz, é necessário possuir um vínculo operacional válido com papel `JUDGE`, além da atribuição correspondente à categoria.

---

# 🏷️ Categorias

Funcionalidades:

- criar categoria vinculada a um evento;
- listar categorias de um evento;
- buscar categoria por ID;
- atualizar categoria;
- desativar categoria.

Cada categoria pode possuir:

- nome;
- slug;
- descrição;
- regras;
- faixa etária;
- nível;
- indicação de categoria individual ou em crew.

---

# 🕺 Atletas

Funcionalidades:

- criar atleta;
- listar atletas;
- buscar atleta por ID;
- atualizar atleta;
- desativar atleta.

O cadastro de atleta é separado da conta de usuário. A participação em um evento é controlada pelo vínculo de inscrição.

---

# 👥 Crews

Funcionalidades:

- criar crew;
- listar crews;
- buscar crew por ID;
- atualizar crew;
- desativar crew;
- adicionar membro à crew;
- remover membro da crew.

---

# 📝 Inscrições

O módulo `event-participants` representa a inscrição de um atleta em uma categoria de um evento.

Funcionalidades:

- criar inscrição;
- listar inscrições;
- buscar inscrição por ID;
- atualizar inscrição;
- aprovar inscrição;
- reprovar inscrição;
- cancelar inscrição;
- validar evento, categoria, atleta e crew, quando aplicável;
- bloquear inscrições duplicadas.

A unicidade considera:

```text
eventId + categoryId + athleteId
```

Constraint Prisma:

```prisma
@@unique([eventId, categoryId, athleteId])
```

---

# 🧱 Brackets, batalhas e rounds

O módulo `brackets` controla a estrutura eliminatória das categorias.

## Tipos de bracket

```text
TOP8
TOP16
```

| Tipo | Fase inicial | Batalhas iniciais |
|---|---|---:|
| `TOP8` | `QUARTER_FINAL` | 4 |
| `TOP16` | `ROUND_OF_16` | 8 |

## Geração de brackets

A geração de chave:

- valida se evento e categoria existem e estão ativos;
- valida se a categoria pertence ao evento;
- valida a quantidade necessária de inscrições aprovadas;
- impede chave duplicada para o mesmo evento, categoria e tipo;
- cria automaticamente as batalhas iniciais;
- atribui dois competidores ativos por batalha:
  - `RED`;
  - `BLUE`.

## Status da batalha

Fluxo permitido:

```text
PENDING → ONGOING → FINISHED
```

Transições inválidas são bloqueadas.

Uma batalha só pode iniciar quando possui exatamente dois competidores ativos.

## Rounds

Rounds são criados sequencialmente dentro de uma batalha.

Regras:

- rounds só podem ser criados em batalhas ativas com status `PENDING`;
- a quantidade deve ser um inteiro maior que zero;
- rounds são criados inicialmente com status `PENDING`;
- rounds possuem ordem sequencial;
- uma batalha não pode possuir estruturas ativas duplicadas de rounds;
- não é possível criar rounds em batalha `ONGOING` ou `FINISHED`.

Constraint:

```prisma
@@unique([battleId, order])
```

## Status do round

Fluxo permitido:

```text
PENDING → ONGOING → FINISHED
```

Regras adicionais:

- um round só pode iniciar se a batalha estiver `ONGOING`;
- um round posterior só pode iniciar após o anterior ser finalizado;
- rounds finalizados não podem retornar a estados anteriores;
- scorecards só podem ser criados ou submetidos conforme as regras de estado do round.

---

# ⚖️ Julgamento TRIAD

O módulo `judging` implementa a estrutura de julgamento das batalhas.

Modelos principais:

```text
JudgeAssignment
JudgingConfiguration
JudgeCriterion
JudgeScorecard
JudgeCriterionScore
```

## Atribuição de juízes

Um juiz precisa:

1. possuir um `StaffMember` ativo;
2. estar vinculado ao evento por meio de `EventStaff`;
3. possuir papel operacional `JUDGE`;
4. receber uma atribuição ativa na categoria por meio de `JudgeAssignment`.

Funcionalidades:

- atribuir juiz a uma categoria;
- listar juízes de uma categoria;
- validar vínculo `EventStaff` ativo;
- validar papel `JUDGE`;
- validar compatibilidade entre evento e categoria;
- bloquear atribuição duplicada;
- desativar atribuição logicamente.

Constraint:

```prisma
@@unique([eventStaffId, categoryId])
```

## Configuração de julgamento

Cada categoria pode possuir versões de configuração de julgamento.

Tipos de interface:

```text
LEVEL_A
LEVEL_B
TRIAD
CUSTOM
```

Finalidades:

```text
BATTLE
PRESELECTION
```

Status:

```text
DRAFT
PUBLISHED
ARCHIVED
```

Funcionalidades:

- criar configuração em `DRAFT`;
- criar critérios em uma configuração de rascunho;
- listar critérios ativos;
- atualizar critérios em `DRAFT`;
- reordenar critérios;
- desativar critério;
- criar nova versão a partir de uma configuração;
- publicar configuração;
- arquivar automaticamente a versão publicada anterior da mesma categoria e finalidade;
- impedir edição de configuração ou critério publicado;
- validar pesos antes da publicação.

Regras de publicação:

- deve existir pelo menos um critério ativo;
- a soma dos pesos ativos deve ser igual a `100.00`;
- a configuração publicada deve estar ativa;
- configurações publicadas são imutáveis;
- a publicação de uma nova versão arquiva a versão anterior da mesma categoria e finalidade.

Exemplo de configuração TRIAD:

| Código | Nome | Peso |
|---|---|---:|
| `PHYSICAL` | Qualidade Física | 33.34 |
| `ARTISTIC` | Qualidade Artística | 33.33 |
| `INTERPRETATIVE` | Qualidade Interpretativa | 33.33 |
| **Total** | | **100.00** |

Constraints:

```prisma
@@unique([categoryId, purpose, version])
@@unique([judgingConfigurationId, code])
@@unique([judgingConfigurationId, order])
```

## Scorecards e notas

Um scorecard representa a avaliação de um juiz para um round específico.

Relacionamento conceitual:

```text
JudgeAssignment
  → JudgeScorecard
    → Round
    → JudgingConfiguration
    → JudgeCriterionScore
      → BattleCompetitor
      → JudgeCriterion
```

Status:

```text
DRAFT
SUBMITTED
```

### Criação de scorecard

A criação valida:

- round existente e ativo;
- batalha em `ONGOING`;
- round em `ONGOING`;
- batalha com exatamente dois competidores ativos;
- atribuição de juiz ativa;
- juiz ativo e vinculado ao evento e à categoria;
- configuração de julgamento ativa, publicada e compatível com a finalidade;
- critérios ativos na configuração;
- notas correspondentes aos competidores e critérios;
- valores dentro da escala configurada.

Para uma batalha com dois competidores e uma configuração TRIAD com três critérios:

```text
2 competidores × 3 critérios = 6 notas
```

O scorecard é criado com status:

```text
DRAFT
```

Constraints:

```prisma
@@unique([judgeAssignmentId, roundId])
@@unique([judgeScorecardId, battleCompetitorId, judgeCriterionId])
```

### Edição de notas

Enquanto o scorecard estiver em `DRAFT`:

- uma nota pode ser atualizada;
- a nota deve pertencer ao scorecard informado;
- o critério deve pertencer à configuração vinculada;
- a nova nota deve respeitar `minScore` e `maxScore`.

Após a submissão, as notas tornam-se imutáveis.

### Submissão

A submissão valida:

- scorecard ativo e em `DRAFT`;
- round e batalha ainda em `ONGOING`;
- exatamente dois competidores ativos;
- critérios ativos da configuração;
- scorecard completo;
- ausência de notas duplicadas;
- uma nota por competidor e critério;
- escalas válidas para todas as notas.

Quando válido:

```text
DRAFT → SUBMITTED
```

O campo `submittedAt` é preenchido.

---

# 📌 Estado atual do backend

O backend possui módulos funcionais para administração de eventos, inscrições, brackets e julgamento. A camada de autorização contextual está em fase de consolidação e auditoria.

| Story | Descrição | Estado |
|---|---|---|
| US1.1 | Setup backend com NestJS, PostgreSQL e Prisma | Concluída |
| US1.4 | Autenticação com JWT | Concluída |
| US1.5 | Perfis e papéis com RBAC | Concluída |
| US1.6 | CRUD básico de usuários | Concluída |
| US2.1 | Cadastro de eventos | Concluída |
| US2.2 | Gestão de staff do evento | Parcialmente concluída |
| US2.3 | Cadastro de categorias | Concluída |
| US2.4 | Cadastro de atletas | Concluída |
| US2.5 | Cadastro de crews e membros | Concluída |
| US3.1 | Inscrição em categorias | Concluída |
| US3.2 | Aprovação de inscrições | Concluída |
| US4.1 | Geração de chaves TOP8/TOP16 | Concluída |
| US4.2 | Visualização da chave | Concluída |
| US4.3 | Controle de status de batalhas | Concluída |
| US4.4 | Criação, consulta e operação de rounds | Concluída |
| US5.1 | Cadastro de juízes e atribuições | Concluída |
| US5.2 | Configuração de critérios TRIAD | Concluída |
| US5.1b | Scorecard do juiz por round | Concluída |
| US5.3 | Painel de julgamento — backend/API | Concluída |
| — | Memberships e permissões contextuais por evento | Em consolidação |
| — | Auditoria de autorização dos controllers | Em andamento |
| US5.5 | Cálculo de vencedor da batalha | Pendente |
| US5.4 | Pré-seleção por categoria | Pendente |
| US6.1 | Dashboard da mesa | Pendente |
| US6.2 | Dashboard público | Pendente |
| US6.3 | Atualização em tempo real via WebSocket | Pendente |

> A US5.3 está concluída no escopo de backend/API: criação, carregamento, edição e submissão de scorecards. A interface Angular do painel visual com sliders ainda depende da implementação frontend.

---

# 🧪 Fluxos manuais validados

Os fluxos abaixo foram testados manualmente durante o desenvolvimento. A validação da autorização contextual por evento deve ser considerada uma etapa separada, ainda em andamento.

## Segurança e administração

- registro e login com JWT;
- autenticação com Bearer Token;
- RBAC com perfis distintos;
- bloqueio de perfil `ATHLETE` em rota administrativa;
- acesso de `ADMIN` a endpoints protegidos;
- CRUD administrativo de usuários;
- CRUD de eventos;
- CRUD de atletas;
- CRUD de crews;
- gestão de staff;
- vínculos de staff em eventos.

## Inscrições e brackets

- criação de inscrição;
- bloqueio de inscrição duplicada com `409 Conflict`;
- aprovação, reprovação e cancelamento;
- geração de chave `TOP8`;
- geração de chave `TOP16`;
- visualização de chave por evento e categoria;
- persistência de competidores `RED` e `BLUE`;
- transição de batalha `PENDING → ONGOING → FINISHED`;
- bloqueio de transições inválidas;
- criação sequencial de rounds;
- listagem de rounds em ordem crescente;
- bloqueio de criação duplicada de rounds;
- bloqueio de criação de rounds em batalhas `ONGOING` ou `FINISHED`;
- transição de round `PENDING → ONGOING → FINISHED`;
- bloqueio de início de round quando a batalha não está em andamento;
- bloqueio de início de round posterior sem finalização do anterior.

## Julgamento

- criação de `JudgeAssignment`;
- bloqueio de atribuição duplicada;
- desativação lógica de atribuição;
- criação de configuração em `DRAFT`;
- criação, edição, reordenação e desativação de critérios;
- publicação com pesos somando `100.00`;
- versionamento e clonagem de configuração;
- arquivamento de configuração publicada anterior;
- imutabilidade de configuração publicada;
- criação de scorecard em round `ONGOING`;
- criação transacional de scorecard e notas;
- validação de seis notas para dois competidores e três critérios;
- consulta de scorecards por round;
- bloqueio de scorecard duplicado por juiz e round;
- consulta individual de scorecard;
- atualização de nota em scorecard `DRAFT`;
- validação de escala de nota;
- submissão de scorecard;
- preenchimento de `submittedAt`;
- bloqueio de edição após `SUBMITTED`;
- bloqueio de nova submissão após `SUBMITTED`.

---

# 🧪 Dados de teste

O ambiente local foi utilizado para validar um fluxo de julgamento com:

- categoria de Breaking;
- bracket `TOP8`;
- batalha em andamento;
- round em andamento;
- juiz vinculado ao evento e atribuído à categoria;
- configuração TRIAD publicada.

Fluxo de referência:

```text
Categoria ativa
  → Inscrições aprovadas
  → Bracket TOP8 gerado
  → Batalha com RED e BLUE
  → Batalha ONGOING
  → Round 1 ONGOING
  → JudgeAssignment ativa
  → Configuração TRIAD BATTLE PUBLISHED
  → Scorecard DRAFT criado
  → Notas persistidas
  → Nota editada
  → Scorecard SUBMITTED
  → Edição bloqueada
```

Os dados de teste devem ser tratados como dados exclusivos do ambiente de desenvolvimento. Não utilizar credenciais de teste em produção.

---

# 🧪 Padrões adotados

## Validação

As entradas utilizam DTOs com `class-validator` e `ValidationPipe`.

Configuração global:

```ts
app.useGlobalPipes(
  new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: true,
  }),
);
```

Princípios:

- payloads inválidos são rejeitados;
- propriedades não permitidas são bloqueadas;
- UUIDs de rota são validados;
- enums são validados;
- notas respeitam os limites definidos;
- regras contextuais são validadas na camada de serviço.

## Autenticação e autorização

A autenticação identifica o usuário por meio do JWT.

A autorização combina:

- guards globais de autenticação;
- RBAC para restrições por papel;
- memberships para vínculos com eventos;
- permissões contextuais para operações específicas;
- resolução de recursos para identificar o evento relacionado;
- validações de domínio nos services.

A autorização no guard não substitui as validações de integridade e propriedade dos recursos realizadas pelos serviços.

## Swagger e OpenAPI

Com a aplicação em execução, a documentação está disponível em:

```text
http://localhost:3000/docs
```

A documentação utiliza decorators do NestJS e descreve:

- endpoints;
- parâmetros;
- DTOs;
- schemas;
- códigos de resposta;
- autenticação Bearer Token.

Tags de domínio incluem:

```text
auth
users
events
Staff Members
Event Staff
event-participants
categories
athletes
crews
Brackets
Judge Assignments
Judging Configurations
Judge Scorecards
```

## Soft delete

Os principais módulos utilizam `isActive: false` para desativação lógica, preservando o histórico de registros e relacionamentos.

Essa estratégia é aplicada, conforme o modelo, a:

- usuários;
- eventos;
- categorias;
- atletas;
- crews;
- staff;
- vínculos de staff;
- inscrições;
- brackets;
- batalhas;
- rounds;
- atribuições de juízes;
- configurações e critérios;
- scorecards.

## Prisma e integridade

O Prisma é responsável pela modelagem relacional, acesso ao banco e constraints.

Exemplos de constraints relevantes:

```prisma
@@unique([eventId, categoryId, athleteId])
@@unique([eventId, categoryId, type])
@@unique([battleId, side])
@@unique([battleId, eventParticipantId])
@@unique([battleId, order])
@@unique([eventStaffId, categoryId])
@@unique([categoryId, purpose, version])
@@unique([judgingConfigurationId, code])
@@unique([judgingConfigurationId, order])
@@unique([judgeAssignmentId, roundId])
@@unique([judgeScorecardId, battleCompetitorId, judgeCriterionId])
```

As constraints complementam as validações de serviço e ajudam a preservar a integridade dos dados em cenários concorrentes.

## Migrations

Após alterações em `prisma/schema.prisma`:

```bash
npx prisma format
npx prisma migrate dev --name nome-da-migration
npx prisma generate
```

As migrations versionam as alterações do banco e permitem manter o schema alinhado entre ambientes.

---

# ▶️ Como executar o projeto

## 1. Instalar dependências

```bash
npm install
```

## 2. Configurar variáveis de ambiente

Crie um arquivo `.env` na raiz do backend:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/triad_db"
JWT_SECRET="sua_chave_jwt"
PORT=3000
```

Utilize credenciais próprias para cada ambiente. Não versione arquivos `.env` ou segredos no Git.

## 3. Aplicar migrations

```bash
npx prisma migrate dev
npx prisma generate
```

## 4. Executar em desenvolvimento

```bash
npm run start:dev
```

## 5. Acessar a documentação

```text
http://localhost:3000/docs
```

A aplicação utiliza o prefixo global `/api/v1` para as rotas da API, conforme a configuração atual.

---

# 🌐 Principais endpoints

Os caminhos abaixo representam os endpoints dos controllers. Em requisições HTTP, considere o prefixo global `/api/v1`.

## Autenticação

```http
POST /auth/register
POST /auth/login
```

## Usuários

```http
GET   /users
GET   /users/{id}
PATCH /users/{id}
PATCH /users/{id}/deactivate
```

## Eventos

```http
POST  /events
GET   /events
GET   /events/{id}
PATCH /events/{id}
PATCH /events/{id}/deactivate
```

## Staff e vínculos

```http
POST  /staff-members
GET   /staff-members
GET   /staff-members/{id}
PATCH /staff-members/{id}
PATCH /staff-members/{id}/deactivate

POST  /events/{eventId}/staff
GET   /events/{eventId}/staff
GET   /events/{eventId}/staff/{id}
PATCH /events/{eventId}/staff/{id}
PATCH /events/{eventId}/staff/{id}/deactivate
```

## Inscrições

```http
POST  /event-participants
GET   /event-participants
GET   /event-participants/{id}
PATCH /event-participants/{id}
PATCH /event-participants/{id}/approve
PATCH /event-participants/{id}/reject
PATCH /event-participants/{id}/cancel
```

## Brackets, batalhas e rounds

```http
POST  /brackets/generate
GET   /brackets/event/{eventId}/category/{categoryId}

PATCH /brackets/battles/{battleId}/status

POST  /brackets/battles/{battleId}/rounds
GET   /brackets/battles/{battleId}/rounds

PATCH /brackets/rounds/{roundId}/status
```

## Atribuição de juízes

```http
POST  /judge-assignments/category/{categoryId}
GET   /judge-assignments/category/{categoryId}
PATCH /judge-assignments/category/{categoryId}/{assignmentId}/deactivate
```

## Configurações de julgamento

```http
POST   /judging-configurations/category/{categoryId}
GET    /judging-configurations/category/{categoryId}

POST   /judging-configurations/{configurationId}/criteria
GET    /judging-configurations/{configurationId}/criteria
PATCH  /judging-configurations/{configurationId}/criteria/reorder
PATCH  /judging-configurations/{configurationId}/criteria/{criterionId}
DELETE /judging-configurations/{configurationId}/criteria/{criterionId}

POST   /judging-configurations/{configurationId}/publish
POST   /judging-configurations/{configurationId}/versions
```

## Scorecards

```http
POST  /rounds/{roundId}/scorecards
GET   /rounds/{roundId}/scorecards

GET   /scorecards/{scorecardId}
PATCH /scorecards/{scorecardId}/criterion-scores/{criterionScoreId}
POST  /scorecards/{scorecardId}/submit
```

> A lista é uma referência dos principais endpoints. Consulte o Swagger para conferir os contratos, parâmetros e respostas efetivamente expostos pela versão em execução.

---

# 🧰 Qualidade e manutenção

Práticas adotadas:

- DTOs para validação e documentação;
- `ValidationPipe` global;
- services com regras de negócio centralizadas;
- separação modular por domínio;
- autenticação JWT;
- RBAC e autorização contextual por evento;
- soft delete para preservação de histórico;
- constraints compostas no banco;
- transações Prisma para operações dependentes;
- documentação OpenAPI;
- testes manuais via Swagger;
- migrations versionadas;
- validação de estados de batalha, round e scorecard;
- imutabilidade após publicação de configuração e submissão de scorecard.

## Verificações recomendadas antes de concluir uma alteração

```bash
npx tsc --noEmit
npm run build
```

Além da compilação, alterações na autorização devem ser verificadas com testes HTTP que contemplem:

- usuário sem autenticação;
- usuário autenticado sem papel global permitido;
- usuário sem membership no evento;
- membership suspensa ou revogada;
- organizador `OWNER`;
- organizador `COLLABORATOR`;
- juiz atribuído e não atribuído;
- usuário com vínculo em outro evento;
- tentativa de acessar recurso pertencente a outro evento;
- tentativa de combinar `eventId` com recurso de outro evento;
- usuário `ADMIN`.

A compilação confirma consistência de tipos e construção da aplicação, mas não comprova que as regras de autorização estão corretas.

---

# 📝 Próximos passos

Prioridades de evolução do backend:

1. **Consolidar autorização contextual**
   - revisar controllers e decorators;
   - validar permissões por operação;
   - garantir coerência entre recursos e eventos;
   - testar os diferentes níveis de membership;
   - revisar possíveis acessos indevidos entre eventos.

2. **US5.5 — Cálculo de vencedor**
   - consolidar avaliações submetidas;
   - definir critério de decisão e desempate;
   - persistir resultado de round e batalha.

3. **US4.5 — Avanço automático na chave**
   - avançar vencedor para a próxima fase;
   - integrar com o resultado consolidado da batalha.

4. **US5.4 — Pré-seleção por categoria**
   - implementar classificação Top N;
   - tratar categorias com participantes acima da capacidade inicial da chave.

5. **US6.1 e US6.2 — Dashboards**
   - dashboard da mesa;
   - dashboard público/telão.

6. **US6.3 — Atualização em tempo real**
   - WebSocket para atualizações de julgamento, mesa e telão.

7. **US5.6 e US7.4 — Auditoria**
   - trilha de eventos de julgamento;
   - logs operacionais e de segurança.

---

# 📌 Visão geral

A TRIAD API fornece a base backend para administrar eventos competitivos de dança e executar seus principais fluxos operacionais.

O fluxo funcional já desenvolvido contempla:

```text
Autenticação
  → Usuários e papéis
  → Eventos e memberships
  → Categorias
  → Atletas e crews
  → Inscrições e aprovação
  → Brackets TOP8/TOP16
  → Batalhas e rounds
  → Staff e atribuições de juízes
  → Configurações TRIAD versionadas
  → Scorecards por round
  → Notas por competidor e critério
  → Edição em rascunho
  → Submissão e bloqueio de alterações
```

O próximo marco técnico é consolidar a autorização contextual por evento e garantir que cada operação respeite o papel, a membership e a propriedade do recurso acessado.

Em seguida, a evolução funcional seguirá para o cálculo de vencedores, avanço automático nas chaves, pré-seleção e dashboards operacionais.
