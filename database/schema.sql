-- Vértice Help Desk — esquema do banco (PostgreSQL)
-- Entidades da documentação (seção 11): usuários, funcionários, setores, técnicos
-- (usuários com perfil 'tecnico'), equipamentos, categorias, chamados,
-- atendimentos (diagnóstico/solução do chamado) e histórico (ticket_events).

create table if not exists departments (
  id          text primary key,
  name        text not null,
  code        text not null unique,
  description text not null default '',
  manager_id  text,
  location    text not null,
  icon        text not null default 'building',
  created_at  date not null default current_date
);

create table if not exists employees (
  id             text primary key,
  name           text not null,
  cpf            text not null unique,
  email          text not null unique,
  phone          text not null,
  department_id  text not null references departments(id),
  role           text not null,
  admission_date date not null,
  status         text not null check (status in ('ativo','inativo')),
  avatar_url     text
);

alter table departments drop constraint if exists departments_manager_fk;
alter table departments add constraint departments_manager_fk
  foreign key (manager_id) references employees(id) on delete set null;

create table if not exists users (
  id                   text primary key,
  employee_id          text not null unique references employees(id) on delete cascade,
  email                text not null unique,
  role                 text not null check (role in ('admin','tecnico','funcionario')),
  active               boolean not null default true,
  password_hash        text not null,
  must_change_password boolean not null default false,
  last_login_at        timestamptz,
  created_at           timestamptz not null default now()
);

create table if not exists categories (
  id          text primary key,
  name        text not null unique,
  description text not null default '',
  icon        text not null default 'help',
  active      boolean not null default true
);

create table if not exists equipment (
  id             text primary key,
  name           text not null,
  asset_tag      text not null unique,
  category       text not null,
  brand          text not null,
  model          text not null,
  responsible_id text references employees(id) on delete set null,
  department_id  text not null references departments(id),
  condition      text not null check (condition in ('novo','bom','regular','ruim','manutencao')),
  acquired_at    date not null,
  notes          text
);

create table if not exists tickets (
  id                text primary key,
  number            text not null unique,
  title             text not null,
  description       text not null check (length(trim(description)) > 0),
  requester_id      text references employees(id) on delete set null,
  department_id     text not null references departments(id),
  equipment_id      text references equipment(id) on delete set null,
  category          text not null references categories(id),
  priority          text not null check (priority in ('baixa','media','alta','urgente')),
  status            text not null default 'aberto'
                    check (status in ('aberto','em_atendimento','em_analise','resolvido','encerrado')),
  technician_id     text references employees(id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  first_response_at timestamptz,
  resolved_at       timestamptz,
  closed_at         timestamptz,
  diagnosis         text,
  solution          text,
  attachments       jsonb not null default '[]',
  -- regra de negócio: resolvido/encerrado exige solução registrada
  constraint tickets_solution_required check (status not in ('resolvido','encerrado') or solution is not null)
);
create index if not exists tickets_status_idx on tickets(status);
create index if not exists tickets_requester_idx on tickets(requester_id);
create index if not exists tickets_technician_idx on tickets(technician_id);

create table if not exists ticket_events (
  id         text primary key,
  ticket_id  text not null references tickets(id) on delete cascade,
  type       text not null,
  author_id  text,
  created_at timestamptz not null default now(),
  message    text,
  from_value text,
  to_value   text
);
create index if not exists ticket_events_ticket_idx on ticket_events(ticket_id, created_at);

create table if not exists notifications (
  id          text primary key,
  title       text not null,
  description text not null,
  created_at  timestamptz not null default now(),
  read        boolean not null default false,
  link        text,
  kind        text not null,
  audience    text[] not null,
  employee_id text
);

-- Configurações em chave/valor: 'company' e 'permissions'
create table if not exists settings (
  key   text primary key,
  value jsonb not null
);

-- O acesso é só pelo back-end (conexão direta). RLS ligada sem políticas
-- bloqueia a API pública do Supabase para essas tabelas.
alter table departments   enable row level security;
alter table employees     enable row level security;
alter table users         enable row level security;
alter table categories    enable row level security;
alter table equipment     enable row level security;
alter table tickets       enable row level security;
alter table ticket_events enable row level security;
alter table notifications enable row level security;
alter table settings      enable row level security;

-- Busca sem acento e sem diferenciar maiúsculas (sem depender da extensão unaccent)
create or replace function unaccent_lower(text) returns text language sql immutable as $$
  select lower(translate($1,
    'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇçÑñ',
    'AAAAAaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCcNn'))
$$;
