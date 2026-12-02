CREATE TABLE IF NOT EXISTS departments (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL,
    manager_id TEXT NULL,
    location TEXT NOT NULL,
    icon TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (manager_id) REFERENCES employees(id)
);


CREATE TABLE IF NOT EXISTS employees (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    cpf TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL,
    department_id TEXT NOT NULL,
    role TEXT NOT NULL,
    admission_date TEXT NOT NULL,
    status TEXT CHECK (
        status IN ('ativo', 'inativo')
    ) NOT NULL DEFAULT 'ativo',
    avatar_url TEXT NULL,

    CONSTRAINT fk_employee_department
        FOREIGN KEY (department_id)
        REFERENCES departments(id)
);


CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY NOT NULL,
    employee_id TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,

    role TEXT CHECK (
        role IN ('admin', 'tecnico', 'funcionario')
    ) NOT NULL,

    active INTEGER NOT NULL DEFAULT 1
        CHECK (active IN (0, 1)),

    must_change_password INTEGER NOT NULL DEFAULT 0
        CHECK (must_change_password IN (0, 1)),

    last_login_at TEXT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_user_employee
        FOREIGN KEY (employee_id)
        REFERENCES employees(id)
);


CREATE TABLE IF NOT EXISTS equipment (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    asset_tag TEXT NOT NULL UNIQUE,

    category TEXT CHECK (
        category IN (
            'computador',
            'notebook',
            'impressora',
            'monitor',
            'roteador',
            'periferico',
            'telefone'
        )
    ) NOT NULL,

    brand TEXT NOT NULL,
    model TEXT NOT NULL,
    responsible_id TEXT NULL,
    department_id TEXT NOT NULL,

    equipment_condition TEXT CHECK (
        equipment_condition IN (
            'novo',
            'bom',
            'regular',
            'ruim',
            'manutencao'
        )
    ) NOT NULL,

    acquired_at TEXT NOT NULL,
    notes TEXT NULL,

    CONSTRAINT fk_equipment_employee
        FOREIGN KEY (responsible_id)
        REFERENCES employees(id),

    CONSTRAINT fk_equipment_department
        FOREIGN KEY (department_id)
        REFERENCES departments(id)
);


CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL,
    icon TEXT NOT NULL,

    active INTEGER NOT NULL DEFAULT 1
        CHECK (active IN (0, 1))
);


CREATE TABLE IF NOT EXISTS tickets (
    id TEXT PRIMARY KEY NOT NULL,
    ticket_number TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    requester_id TEXT NOT NULL,
    department_id TEXT NOT NULL,
    equipment_id TEXT NULL,
    category_id TEXT NOT NULL,

    priority TEXT CHECK (
        priority IN (
            'baixa',
            'media',
            'alta',
            'urgente'
        )
    ) NOT NULL,

    status TEXT CHECK (
        status IN (
            'aberto',
            'em_atendimento',
            'em_analise',
            'resolvido',
            'encerrado'
        )
    ) NOT NULL DEFAULT 'aberto',

    technician_id TEXT NULL,

    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    first_response_at TEXT NULL,
    resolved_at TEXT NULL,
    closed_at TEXT NULL,

    diagnosis TEXT NULL,
    solution TEXT NULL,

    CONSTRAINT fk_ticket_requester
        FOREIGN KEY (requester_id)
        REFERENCES employees(id),

    CONSTRAINT fk_ticket_technician
        FOREIGN KEY (technician_id)
        REFERENCES employees(id),

    CONSTRAINT fk_ticket_department
        FOREIGN KEY (department_id)
        REFERENCES departments(id),

    CONSTRAINT fk_ticket_equipment
        FOREIGN KEY (equipment_id)
        REFERENCES equipment(id),

    CONSTRAINT fk_ticket_category
        FOREIGN KEY (category_id)
        REFERENCES categories(id),

    CONSTRAINT ck_ticket_title
        CHECK (length(TRIM(title)) > 0),

    CONSTRAINT ck_ticket_description
        CHECK (length(TRIM(description)) > 0),

    CONSTRAINT ck_ticket_solution
        CHECK (
            status NOT IN ('resolvido', 'encerrado')
            OR (
                solution IS NOT NULL
                AND length(TRIM(solution)) > 0
            )
        )
);


CREATE TABLE IF NOT EXISTS ticket_events (
    id TEXT PRIMARY KEY NOT NULL,
    ticket_id TEXT NOT NULL,

    event_type TEXT CHECK (
        event_type IN (
            'created',
            'assigned',
            'status_changed',
            'comment',
            'diagnosis',
            'solution',
            'closed',
            'priority_changed'
        )
    ) NOT NULL,

    author_id TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    message TEXT NULL,
    from_value TEXT NULL,
    to_value TEXT NULL,

    CONSTRAINT fk_event_ticket
        FOREIGN KEY (ticket_id)
        REFERENCES tickets(id),

    CONSTRAINT fk_event_author
        FOREIGN KEY (author_id)
        REFERENCES employees(id)
);


CREATE TABLE IF NOT EXISTS attachments (
    id TEXT PRIMARY KEY NOT NULL,
    ticket_id TEXT NOT NULL,
    name TEXT NOT NULL,

    size_bytes INTEGER NOT NULL
        CHECK (size_bytes >= 0),

    mime_type TEXT NOT NULL,
    storage_key TEXT NULL,

    CONSTRAINT fk_attachment_ticket
        FOREIGN KEY (ticket_id)
        REFERENCES tickets(id)
);


-- Índices para melhorar o desempenho das consultas.

CREATE INDEX IF NOT EXISTS ix_ticket_status_created
ON tickets (status, created_at);

CREATE INDEX IF NOT EXISTS ix_ticket_technician_status
ON tickets (technician_id, status);

CREATE INDEX IF NOT EXISTS ix_ticket_department_created
ON tickets (department_id, created_at);

CREATE INDEX IF NOT EXISTS ix_event_ticket_created
ON ticket_events (ticket_id, created_at);