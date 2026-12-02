INSERT INTO categories (
    id,
    name,
    description,
    icon,
    active
) VALUES

(
    'hardware',
    'Hardware',
    'Problemas com computadores e periféricos.',
    'cpu',
    TRUE
),

(
    'software',
    'Software',
    'Instalação, licenças e erros em programas.',
    'app',
    TRUE
),

(
    'rede',
    'Rede e Internet',
    'Problemas de conectividade.',
    'wifi',
    TRUE
),

(
    'sistemas',
    'Sistemas',
    'Problemas em sistemas internos.',
    'server',
    TRUE
),

(
    'impressoras',
    'Impressoras',
    'Impressão e digitalização.',
    'printer',
    TRUE
),

(
    'acesso',
    'Acesso e permissões',
    'Contas e permissões de acesso.',
    'key',
    TRUE
),

(
    'outros',
    'Outros',
    'Demais solicitações de TI.',
    'help',
    TRUE
)

ON CONFLICT(id) DO NOTHING;