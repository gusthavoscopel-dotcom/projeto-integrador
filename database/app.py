from flask import Flask, jsonify, request
from pathlib import Path
from contextlib import closing
import sqlite3
import uuid

app = Flask(__name__)

BANCO = Path(__file__).parent / "vertice.db"


def conectar():
    conexao = sqlite3.connect(BANCO)
    conexao.row_factory = sqlite3.Row
    conexao.execute("PRAGMA foreign_keys = ON")
    return conexao


@app.route("/api/status")
def status():
    with closing(conectar()) as c:
        return jsonify({
            "mensagem": "Banco conectado com sucesso!",
            "funcionarios": c.execute(
                "SELECT COUNT(*) FROM employees"
            ).fetchone()[0],
            "chamados": c.execute(
                "SELECT COUNT(*) FROM tickets"
            ).fetchone()[0]
        })


@app.route("/api/categories", methods=["GET", "POST"])
@app.route("/api/categories/<id>", methods=["PUT", "DELETE"])
def categorias(id=None):

    try:
        with closing(conectar()) as c, c:

            if request.method == "GET":
                registros = c.execute("""
                    SELECT categories.*, COUNT(tickets.id) AS ticketCount
                    FROM categories
                    LEFT JOIN tickets
                    ON categories.id = tickets.category_id
                    GROUP BY categories.id
                    ORDER BY categories.rowid
                """).fetchall()

                return jsonify([
                    {**dict(r), "active": bool(r["active"])}
                    for r in registros
                ])

            if request.method == "DELETE":
                resultado = c.execute(
                    "DELETE FROM categories WHERE id = ?", (id,)
                )

                if not resultado.rowcount:
                    return jsonify(message="Categoria não encontrada."), 404

                return "", 204

            dados = request.get_json(silent=True)

            if not isinstance(dados, dict):
                return jsonify(message="Dados inválidos."), 400

            nome = dados.get("name", "")
            descricao = dados.get("description", "")
            icone = dados.get("icon", "help")
            ativo = dados.get("active", True)

            if (
                not isinstance(nome, str)
                or len(nome.strip()) < 3
                or not isinstance(descricao, str)
                or not isinstance(ativo, bool)
                or icone not in [
                    "cpu", "app", "wifi", "server", "printer",
                    "key", "help", "phone", "mail", "shield",
                    "database", "camera"
                ]
            ):
                return jsonify(message="Dados inválidos."), 422

            nome = nome.strip()

            if request.method == "POST":
                id = str(uuid.uuid4())

                c.execute("""
                    INSERT INTO categories
                    (id, name, description, icon, active)
                    VALUES (?, ?, ?, ?, ?)
                """, (id, nome, descricao, icone, ativo))

            else:
                resultado = c.execute("""
                    UPDATE categories
                    SET name = ?, description = ?,
                        icon = ?, active = ?
                    WHERE id = ?
                """, (nome, descricao, icone, ativo, id))

                if not resultado.rowcount:
                    return jsonify(message="Categoria não encontrada."), 404

            registro = c.execute(
                "SELECT * FROM categories WHERE id = ?", (id,)
            ).fetchone()

            return jsonify({
                **dict(registro),
                "active": bool(registro["active"])
            })

    except sqlite3.IntegrityError:
        return jsonify({
            "message": "Categoria duplicada ou vinculada a chamados."
        }), 409


from ticket_api import registrar_chamados

registrar_chamados(app, conectar)


if __name__ == "__main__":
    app.run(port=5000)