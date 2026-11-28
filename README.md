# Vértice — Gestão Empresarial e Help Desk (Front-end)

Front-end do Projeto Integrador de ADS: gestão de funcionários, departamentos e equipamentos, e central de chamados de suporte técnico. Todos os dados são fictícios (empresa "Aurora Distribuidora") e ficam salvos no navegador (localStorage) para a demonstração.

## Como rodar

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # build de produção em /dist
npm run build:demo # um único index.html autocontido em /dist-demo
npm test           # testes da camada de serviços (Vitest)
```

Requisitos: Node 20+.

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

## Integração com o back-end

1. Crie um `.env` com `VITE_API_URL=https://sua-api/api`.
2. O back-end previsto é em Python (ex.: FastAPI ou Django REST) com MySQL/PostgreSQL; o front-end só depende do formato JSON das respostas, então qualquer framework serve.
3. Em cada serviço, cada função tem um comentário `TODO(API)` com o endpoint sugerido. Troque o corpo `simulate(() => ...)` por uma chamada ao cliente HTTP já pronto em `services/api.ts`:

```ts
// antes (mock)
list(filters, page, pageSize) {
  return simulate(() => { /* filtra o db local */ });
}
// depois (API real)
list(filters, page, pageSize) {
  const q = new URLSearchParams({ ...filters, page: String(page), pageSize: String(pageSize) });
  return http<Paginated<EmployeeView>>(`/employees?${q}`);
}
```

3. As assinaturas não mudam, então nenhuma tela precisa ser alterada. Os formatos de resposta esperados estão em `src/types` (ex.: `Paginated<T>`, `TicketView`, `EmployeeView`).
4. Erros: o back-end deve responder `{ message, field? }`. O `http()` converte em `ApiError`; os formulários já destacam o campo indicado em `field` (ex.: CPF duplicado → 409, `field: "cpf"`).
5. Autenticação: `services/authService.ts` (login, sessão, logout). O token salvo em `localStorage['vertice:token']` já é enviado no cabeçalho `Authorization` por `http()`.
6. Depois de integrado, `services/db.ts`, `services/storage.ts` e a pasta `data/` podem ser removidos.

### Endpoints previstos

| Serviço | Endpoints |
|---|---|
| authService | `POST /auth/login`, `GET /auth/me`, `POST /auth/logout`, `PUT /auth/password` |
| employeeService | `GET/POST /employees`, `GET/PUT/DELETE /employees/:id`, `GET /employees?role=technician` |
| departmentService | `GET/POST /departments`, `GET/PUT/DELETE /departments/:id`, `GET /departments/:id/employees` |
| equipmentService | `GET/POST /equipment`, `PUT/DELETE /equipment/:id`, `GET /equipment/summary` |
| ticketService | `GET/POST /tickets`, `GET /tickets/:id`, `GET /tickets/counts`, `POST /tickets/:id/assign`, `PATCH /tickets/:id/status`, `POST /tickets/:id/comments`, `PUT /tickets/:id/diagnosis`, `PUT /tickets/:id/solution`, `POST /tickets/:id/close` |
| reportService | `GET /dashboard/summary`, `GET /reports?period=&departmentId=` |
| notificationService | `GET /notifications`, `PATCH /notifications/:id`, `POST /notifications/read-all` |
| settingsService | `GET/PUT /company`, `PUT /roles/:role/permissions` |
| userService | `GET/POST /users`, `PATCH/DELETE /users/:id`, `POST /users/:id/reset-password` |
| categoryService | `GET/POST /categories`, `PUT/DELETE /categories/:id` |
| ticketService (RF07) | `POST /tickets/:id/assign { technicianId }` |
| searchService | `GET /search?q=` |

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
