# Vértice — Gestão Empresarial e Help Desk

Sistema Web de Help Desk do Projeto Integrador de ADS: front-end em React, API em Python (FastAPI) e banco PostgreSQL. Gestão de funcionários, setores e equipamentos, e central de chamados de suporte técnico. Os dados de demonstração são fictícios (empresa "Aurora Distribuidora").

## Como rodar

Requisitos: Node 20+, Python 3.12+ e PostgreSQL.

```bash
# 1. Banco
createdb helpdesk
psql helpdesk -f database/schema.sql
psql helpdesk -f database/seed.sql      # dados fictícios

# 2. API (Python / FastAPI) — porta 8000
pip install -r requirements.txt uvicorn
export DATABASE_URL=postgresql://postgres:SENHA@localhost:5432/helpdesk
export SECRET_KEY=uma-chave-longa
npm run api                             # documentação interativa em http://localhost:8000/api/docs

# 3. Front-end — porta 5173 (encaminha /api para a porta 8000)
npm install
npm run dev
```

Testes da API (usam um banco real e recarregam o seed): `pip install pytest httpx && npm test`.
Para regerar o seed a partir dos dados fictícios: `npm run seed`.

## Deploy na Vercel

O mesmo projeto publica o front-end (Vite) e a API (função Python em `api/index.py`); o `vercel.json` encaminha `/api/*` para a API.

1. Crie o banco (ex.: Supabase) e rode `database/schema.sql` e `database/seed.sql`.
2. Na Vercel, importe o repositório e defina as variáveis:
   - `DATABASE_URL`: no Supabase, **Connect → Transaction pooler** (porta 6543), com a senha do banco.
   - `SECRET_KEY`: uma chave longa e aleatória.
3. Faça o deploy. Cada push na branch `main` publica de novo.

## Contas de demonstração

Na tela de login há acesso rápido. Senha de todas: `demo1234`.

| Perfil | Pessoa | E-mail |
|---|---|---|
| Administrador | Mariana Costa | mariana.costa@aurora.com.br |
| Técnico | Rafael Lima | rafael.lima@aurora.com.br |
| Funcionário | Juliana Alves | juliana.alves@aurora.com.br |

Qualquer conta da tela **Usuários** também entra com essa senha (contas bloqueadas são recusadas).

Dentro do sistema, o seletor **Perfil** no cabeçalho (ou o menu do avatar) troca de perfil na hora. Em **Configurações → Dados de demonstração** é possível restaurar todos os dados fictícios antes de apresentar.

## Rastreabilidade com a documentação do grupo

| Requisito | Onde está no sistema |
|---|---|
| RF01 Login e autenticação | Tela de login (contas em **Usuários**, conta bloqueada não entra), rotas protegidas por perfil |
| RF02 Funcionários | Funcionários: cadastro, edição, exclusão, filtros |
| RF03 Setores | Departamentos (setores): cadastro, integrantes, responsável |
| RF04 Equipamentos | Equipamentos: inventário, responsável, estado |
| RF05 Abrir chamados | Abrir chamado (com anexos e protocolo) |
| RF06 Categoria e prioridade | Abrir chamado + **Categorias** (cadastro pelo administrador) |
| RF07 Atribuir aos técnicos | Detalhe do chamado → "Atribuir a um técnico" (admin) e "Assumir" (técnico) |
| RF08 Atualizar status | Detalhe do chamado → "Alterar status" (Aberto → Em atendimento → Analisando → Resolvido → Encerrado) |
| RF09 Atendimentos e soluções | Detalhe do chamado → Observação, Diagnóstico, Solução aplicada, Encerrar |
| RF10 Histórico | Linha do tempo do chamado, Meus chamados, Perfil |
| RF11 Pesquisar e filtrar | Central de chamados (status, prioridade, categoria, setor, busca) e busca global |
| RF12 Dashboard | Visão geral e Relatórios |

Regras de negócio da seção 10, todas em `services/ticketService.ts` e `services/ticketRules.ts`: número único (CH-AAAA-NNNN), vínculo com funcionário, descrição obrigatória, criação como "Aberto", atribuição a técnico, histórico de cada alteração, solução obrigatória para "Resolvido", encerrados disponíveis só para consulta.

Entidades da seção 11 → tipos em `src/types`: Usuários (`UserAccount`), Funcionários (`Employee`), Setores (`Department`), Técnicos (contas com perfil `tecnico`), Equipamentos (`Equipment`), Categorias (`Category`), Chamados (`Ticket`), Atendimentos (`diagnosis`/`solution` do chamado), Histórico (`TicketEvent` em `timeline`).

Testes da seção 13: `npm test` (serviços e regras) cobre login e bloqueio, cadastros, abertura, atribuição, status, solução obrigatória, categorias e filtros.

## Stack

React 19 · TypeScript · Vite · Tailwind CSS 3 · React Router 7 · Recharts · Lucide React · Vitest

## Estrutura

```
src/
  components/
    ui/            Biblioteca própria: Button, Field/Input/Select, Modal, Drawer,
                   ConfirmDialog, Dropdown, Tooltip, Tabs, DataTable, Pagination,
                   FileUpload, EmptyState, Skeleton, Badge, Avatar…
    layout/        AppLayout, Sidebar, Header, busca global (Ctrl+K), notificações
    dashboard/     Faixa de indicadores, gráficos de período e barras
    employees/     Formulário e painel de detalhes de funcionário
    departments/   Formulário e ícones de departamento
    equipment/     Formulário de equipamento
    tickets/       Tabela, badges, fluxo de status, linha do tempo, ações do técnico
    reports/       Gráficos dos relatórios e tabela de desempenho
  pages/           Uma pasta por módulo (Dashboard, Employees, Departments, Tickets,
                   Service, Equipment, Reports, Settings, Profile, System)
  services/        ÚNICA camada que acessa dados (ver "Integração")
  data/            Dados fictícios (mock*)
  types/           Interfaces TypeScript das entidades
  hooks/           useAsync, useForm, useChartTheme, utilitários
  contexts/        Auth (sessão e permissões), Preferências (tema), Toasts
  routes/          Rotas, proteção por permissão e itens do menu
  utils/           Formatação, máscaras, validadores, métricas, prazos (SLA), CSV
  styles/          Tokens de cor (variáveis CSS) e estilos base
```

Regras importantes:

- **As telas nunca leem os mocks diretamente.** Toda leitura/escrita passa por `src/services/*Service.ts`.
- **Regras de negócio fora dos componentes:** transições de status do chamado em `services/ticketRules.ts`, validações em `services/validation.ts`, cálculos de indicadores em `utils/metrics.ts`, prazos em `utils/sla.ts`.
- **Permissões** (`types/user.ts → Permission`) controlam o menu (`routes/navigation.ts`) e as rotas (`routes/AppRoutes.tsx`). O administrador pode alterá-las em Configurações → Permissões.

## Back-end (API)

`api/index.py` (FastAPI + psycopg). Rotas principais (todas sob `/api`, documentadas em `/api/docs`):

| Recurso | Rotas |
|---|---|
| Autenticação | `POST /auth/login`, `GET /auth/me`, `PUT /auth/password` |
| Funcionários | `GET/POST /employees`, `GET/PUT/DELETE /employees/{id}`, `GET /technicians` |
| Setores | `GET/POST /departments`, `PUT/DELETE /departments/{id}`, `GET /departments/{id}/employees` |
| Equipamentos | `GET/POST /equipment`, `PUT/DELETE /equipment/{id}`, `GET /equipment/summary`, `GET /equipment/next-tag` |
| Categorias | `GET/POST /categories`, `PUT/DELETE /categories/{id}` |
| Chamados | `GET/POST /tickets`, `GET /tickets/{id}`, `GET /tickets/counts`, `GET /tickets/activity`, `POST /tickets/{id}/assume`, `POST /tickets/{id}/assign`, `PATCH /tickets/{id}/status`, `POST /tickets/{id}/comments`, `PUT /tickets/{id}/diagnosis`, `PUT /tickets/{id}/solution`, `POST /tickets/{id}/close` |
| Usuários | `GET/POST /users`, `PATCH/DELETE /users/{id}`, `POST /users/{id}/reset-password`, `GET /users/without-account` |
| Notificações | `GET /notifications`, `PATCH /notifications/{id}`, `POST /notifications/read-all` |
| Configurações | `GET/PUT /settings/company`, `GET/PUT /settings/permissions`, `POST /settings/reset-demo` |
| Busca | `GET /search?q=` |

Segurança: senhas com hash PBKDF2-SHA256, token assinado (HMAC, 12 h), permissões por perfil verificadas no servidor em cada rota, funcionário só acessa os próprios chamados, consultas SQL sempre parametrizadas, e RLS ligada nas tabelas para bloquear a API pública do Supabase.

O front-end fala com a API só por `src/services/*` (cliente HTTP em `services/api.ts`). Erros seguem `{ message, field }`, e os formulários destacam o campo indicado.

## O que está implementado

- Login com validação e acesso rápido por perfil; troca de perfil ao vivo.
- Visão geral (indicadores, gráficos por período e departamento, desempenho, últimos chamados, atividades) e uma página inicial própria para o perfil Funcionário.
- Funcionários: pesquisa, filtros, paginação, cadastro/edição com máscaras e validação de CPF, foto, detalhes, exclusão com confirmação, exportação CSV.
- Departamentos: distribuição do quadro, cartões com contadores, integrantes, CRUD (exclusão bloqueada se houver funcionários).
- Equipamentos: resumo do inventário, filtros, CRUD (técnico só consulta).
- Central de chamados: filtro pelo fluxo de status, prioridade, categoria, departamento, ordenação, exportação.
- Abrir chamado: categorias e prioridades visuais, anexos com pré-visualização e progresso, protocolo gerado.
- Detalhe do chamado: etapas do ciclo de vida, prazo (SLA), linha do tempo, observações, diagnóstico, solução, troca de status, encerramento.
- Atendimento técnico: filas Disponíveis / Atribuídos a mim / Em andamento / Resolvidos, assumir com um clique.
- Relatórios: período (7/30/90 dias, 6 meses), departamento, gráficos por período, categoria, prioridade, departamento, tempo médio, desempenho dos técnicos; exportação CSV e impressão/PDF.
- Configurações: perfil e senha, preferências, aparência (claro/escuro, cor de destaque, densidade), dados da empresa, matriz de permissões, restauração dos dados.
- Busca global (Ctrl/⌘ + K), notificações, toasts, skeletons, estados vazios e de erro, responsivo do celular ao desktop, navegação por teclado.
