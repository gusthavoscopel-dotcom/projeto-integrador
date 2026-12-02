"""Persistência de chamados do Vértice (demonstração local)."""
from contextlib import closing
from datetime import datetime, timezone
import sqlite3
from flask import jsonify, request

# Nomes do TypeScript -> colunas do SQLite.
CAMPOS = {
    'id': 'id', 'number': 'ticket_number', 'title': 'title',
    'description': 'description', 'requesterId': 'requester_id',
    'departmentId': 'department_id', 'equipmentId': 'equipment_id',
    'category': 'category_id', 'priority': 'priority', 'status': 'status',
    'technicianId': 'technician_id', 'createdAt': 'created_at',
    'updatedAt': 'updated_at', 'firstResponseAt': 'first_response_at',
    'resolvedAt': 'resolved_at', 'closedAt': 'closed_at',
    'diagnosis': 'diagnosis', 'solution': 'solution',
}
EVENTOS = {
    'id': 'id', 'type': 'event_type', 'authorId': 'author_id',
    'createdAt': 'created_at', 'message': 'message',
    'from': 'from_value', 'to': 'to_value',
}
ANEXOS = {'id': 'id', 'name': 'name', 'size': 'size_bytes', 'type': 'mime_type'}
EDITAVEIS = ('status', 'technicianId', 'updatedAt', 'firstResponseAt',
             'resolvedAt', 'closedAt', 'diagnosis', 'solution', 'priority')


def converter(linha, campos):
    return {chave: linha[coluna] for chave, coluna in campos.items()
            if linha[coluna] is not None}


def ler_chamados(c, id=None):
    filtro = ' WHERE id = ?' if id else ''
    params = (id,) if id else ()
    chamados = {r['id']: {**converter(r, CAMPOS), 'timeline': [], 'attachments': []}
                for r in c.execute('SELECT * FROM tickets' + filtro + ' ORDER BY rowid', params)}
    filtro = ' WHERE ticket_id = ?' if id else ''
    for tabela, chave, campos in [('ticket_events', 'timeline', EVENTOS),
                                  ('attachments', 'attachments', ANEXOS)]:
        for r in c.execute(f'SELECT * FROM {tabela}' + filtro + ' ORDER BY rowid', params):
            if r['ticket_id'] in chamados:
                item = converter(r, campos)
                if tabela == 'attachments' and r['storage_key'] and r['storage_key'].startswith('data:image/'):
                    item['previewUrl'] = r['storage_key']
                chamados[r['ticket_id']][chave].append(item)
    return list(chamados.values())


def inserir(c, tabela, dados):
    colunas = ', '.join(dados)
    marcas = ', '.join('?' for _ in dados)
    c.execute(f'INSERT INTO {tabela} ({colunas}) VALUES ({marcas})', tuple(dados.values()))


def protocolo(c):
    maior = max((int(r[0].split('-')[-1]) for r in c.execute('SELECT ticket_number FROM tickets')
                 if r[0].split('-')[-1].isdigit()), default=0)
    return f'CH-{datetime.now().year}-{maior + 1:04d}'


def agora():
    return datetime.now(timezone.utc).isoformat(timespec='milliseconds').replace('+00:00', 'Z')


def salvar(c, dados, id=None):
    """Chamado e histórico são gravados na mesma transação."""
    c.execute('BEGIN IMMEDIATE')
    if id is None:
        if not isinstance(dados.get('title'), str) or len(dados['title'].strip()) < 8:
            raise ValueError('Informe um título com pelo menos 8 caracteres.')
        if not isinstance(dados.get('description'), str) or len(dados['description'].strip()) < 20:
            raise ValueError('Informe uma descrição com pelo menos 20 caracteres.')
        if not c.execute('SELECT 1 FROM categories WHERE id = ? AND active = 1', (dados.get('category'),)).fetchone():
            raise ValueError('Selecione uma categoria ativa.')
        id = dados['id']
        dados.update(number=protocolo(c), status='aberto', createdAt=agora(), updatedAt=agora())
        for campo in ('technicianId', 'firstResponseAt', 'resolvedAt', 'closedAt', 'diagnosis', 'solution'):
            dados.pop(campo, None)
        inserir(c, 'tickets', {col: dados.get(k) for k, col in CAMPOS.items()})
        antigos = []
        for a in dados.get('attachments', []):
            preview = a.get('previewUrl')
            inserir(c, 'attachments', {'ticket_id': id,
                **{col: a.get(k) for k, col in ANEXOS.items()},
                'storage_key': preview if isinstance(preview, str) and preview.startswith('data:image/') else None})
    else:
        encontrados = ler_chamados(c, id)
        if not encontrados:
            raise LookupError('Chamado não encontrado.')
        anterior = encontrados[0]
        if anterior['status'] == 'encerrado':
            raise RuntimeError('Chamado encerrado não aceita alterações.')
        if dados.get('_previousUpdatedAt') != anterior['updatedAt']:
            raise RuntimeError('O chamado foi alterado. Atualize a página e tente novamente.')
        antigos = anterior['timeline']
        dados['updatedAt'] = agora()
        if dados.get('status') == 'encerrado' and anterior['status'] != 'resolvido':
            raise ValueError('Resolva o chamado antes de encerrá-lo.')
        if dados.get('status') in ('resolvido', 'encerrado') and not str(dados.get('solution') or '').strip():
            raise ValueError('Registre a solução antes de finalizar.')
        valores = {CAMPOS[k]: dados.get(k) for k in EDITAVEIS}
        c.execute('UPDATE tickets SET ' + ', '.join(f'{col} = ?' for col in valores) + ' WHERE id = ?',
                  (*valores.values(), id))
    timeline = dados.get('timeline', [])
    if not isinstance(timeline, list) or [e['id'] for e in timeline[:len(antigos)]] != [e['id'] for e in antigos]:
        raise ValueError('Histórico inválido ou desatualizado.')
    novos = timeline[len(antigos):]
    if not novos or (not antigos and novos[0].get('type') != 'created'):
        raise ValueError('A operação precisa de um registro no histórico.')
    for e in novos:
        inserir(c, 'ticket_events', {'ticket_id': id, **{col: e.get(k) for k, col in EVENTOS.items()}})
    return ler_chamados(c, id)[0]


def registrar_chamados(app, conectar):
    @app.route('/api/tickets', methods=['GET', 'POST'])
    @app.route('/api/tickets/<id>', methods=['PUT'])
    def chamados(id=None):
        try:
            with closing(conectar()) as c, c:
                if request.method == 'GET':
                    return jsonify(ler_chamados(c))
                dados = request.get_json(silent=True)
                if not isinstance(dados, dict):
                    return jsonify(message='Dados inválidos.'), 400
                resultado = salvar(c, dados, id)
                return jsonify(resultado), 201 if request.method == 'POST' else 200
        except LookupError:
            return jsonify(message='Chamado não encontrado ou dados incompletos.'), 404
        except RuntimeError as erro:
            return jsonify(message=str(erro)), 409
        except (ValueError, TypeError, AttributeError) as erro:
            return jsonify(message=str(erro)), 422
        except sqlite3.IntegrityError:
            return jsonify(message='Dados duplicados, inválidos ou sem vínculo no banco.'), 409