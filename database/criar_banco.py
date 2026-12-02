from pathlib import Path
import sqlite3


# Localiza a pasta database
pasta = Path(__file__).resolve().parent

# Define o arquivo do banco de dados
arquivo = pasta / "vertice.db"


# Cria uma conexão com o banco de dados
with sqlite3.connect(arquivo) as conexao:

    # Habilita as chaves estrangeiras
    conexao.execute("PRAGMA foreign_keys = ON")

    # Carrega os arquivos SQL
    sql = "\n".join(
        (pasta / nome).read_text(encoding="utf-8")
        for nome in ("schema.sql", "seed.sql", "seed_demo.sql")
    )

    # Executa os comandos SQL em uma transação
    conexao.executescript(
        "BEGIN;\n" + sql + "\nCOMMIT;"
    )

    # Consulta as tabelas existentes
    tabelas = conexao.execute(
        """
        SELECT name
        FROM sqlite_master
        WHERE type = 'table'
        ORDER BY name
        """
    ).fetchall()

    # Verifica a quantidade de categorias
    categorias = conexao.execute(
        "SELECT COUNT(*) FROM categories"
    ).fetchone()[0]


# Exibe os resultados no terminal
print("Banco criado/verificado com sucesso!")

print("Arquivo:", arquivo)

print(
    "Tabelas:",
    ", ".join(nome for (nome,) in tabelas)
)

print("Categorias cadastradas:", categorias)