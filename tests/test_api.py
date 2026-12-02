"""Testes da API contra um Postgres real (seção 13 da documentação).
Uso: DATABASE_URL=postgresql://... pytest api/tests  (o banco é recarregado com o seed)"""
import os
from pathlib import Path

import psycopg
import pytest
from fastapi.testclient import TestClient

from api.index import app, DATABASE_URL

ROOT = Path(__file__).resolve().parents[1]
client = TestClient(app)


@pytest.fixture(scope="module", autouse=True)
def fresh_db():
    with psycopg.connect(DATABASE_URL, autocommit=True) as conn:
        conn.execute((ROOT / "database/schema.sql").read_text())
        conn.execute("truncate users cascade")  # banco vazio: o primeiro login carrega o seed


def login(email):
    r = client.post("/api/auth/login", json={"email": email, "password": "demo1234"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


ADMIN, TECH, EMP = "mariana.costa@aurora.com.br", "rafael.lima@aurora.com.br", "juliana.alves@aurora.com.br"


def test_login_e_controle_de_acesso():
    assert client.post("/api/auth/login", json={"email": ADMIN, "password": "x"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "patricia.gomes@aurora.com.br", "password": "demo1234"}).status_code == 403
    assert client.get("/api/employees").status_code == 401
    emp = login(EMP)
    assert client.get("/api/users", headers=emp).status_code == 403
    # funcionário só vê os próprios chamados
    mine = client.get("/api/tickets?all=1", headers=emp).json()
    assert mine and all(t["requesterId"] == "emp-07" for t in mine)


def test_cadastro_com_validacao():
    adm = login(ADMIN)
    bad = client.post("/api/employees", headers=adm, json={"name": "Ana Souza", "cpf": "111.111.111-11", "email": "a@aurora.com.br", "phone": "27999990000",
                                                         "departmentId": "dep-com", "role": "Analista", "admissionDate": "2025-01-01", "status": "ativo"})
    assert bad.status_code == 422 and bad.json()["field"] == "cpf"
    ok = client.post("/api/employees", headers=adm, json={"name": "Ana Souza", "cpf": "529.982.247-25", "email": "ana.souza@aurora.com.br", "phone": "27999990000",
                                                        "departmentId": "dep-com", "role": "Analista", "admissionDate": "2025-01-01", "status": "ativo"})
    assert ok.status_code == 201 and ok.json()["department"]["name"] == "Comercial"
    page = client.get("/api/employees?search=ana souza", headers=adm).json()
    assert page["total"] == 1
    assert client.delete("/api/departments/dep-ti", headers=adm).status_code == 409


def test_fluxo_completo_do_chamado():
    emp, tech, adm = login(EMP), login(TECH), login(ADMIN)
    r = client.post("/api/tickets", headers=emp, json={"title": "Impressora sem conexão", "description": "A impressora do financeiro não aparece na rede desde cedo.",
                                                    "category": "impressoras", "priority": "alta", "departmentId": "dep-fin"})
    assert r.status_code == 201
    t = r.json()
    assert t["status"] == "aberto" and t["number"].startswith("CH-")
    tid = t["id"]
    # funcionário não pode atender; admin atribui ao técnico (RF07)
    assert client.post(f"/api/tickets/{tid}/assume", headers=emp).status_code == 403
    t = client.post(f"/api/tickets/{tid}/assign", headers=adm, json={"technicianId": "emp-02"}).json()
    assert t["technicianId"] == "emp-02" and t["status"] == "em_atendimento"
    assert client.patch(f"/api/tickets/{tid}/status", headers=tech, json={"status": "resolvido"}).status_code == 422  # sem solução
    client.patch(f"/api/tickets/{tid}/status", headers=tech, json={"status": "em_analise"})
    client.put(f"/api/tickets/{tid}/diagnosis", headers=tech, json={"text": "Endereço IP mudou após reinício."})
    t = client.put(f"/api/tickets/{tid}/solution", headers=tech, json={"text": "IP fixo configurado na impressora."}).json()
    assert t["status"] == "resolvido"
    t = client.post(f"/api/tickets/{tid}/close", headers=tech).json()
    assert t["status"] == "encerrado"
    types = [e["type"] for e in t["timeline"]]
    assert types[0] == "created" and types[-1] == "closed" and "solution" in types
    assert client.post(f"/api/tickets/{tid}/comments", headers=emp, json={"text": "Obrigada!"}).status_code == 409
    # o solicitante foi notificado
    assert any("Atualização" in n["title"] for n in client.get("/api/notifications", headers=emp).json())


def test_filtros_e_contagens():
    adm = login(ADMIN)
    counts = client.get("/api/tickets/counts", headers=adm).json()
    assert counts["todos"] == sum(v for k, v in counts.items() if k != "todos")
    urg = client.get("/api/tickets?priority=urgente&pageSize=100", headers=adm).json()
    assert urg["items"] and all(t["priority"] == "urgente" for t in urg["items"])
    assert client.get("/api/search?q=impressora", headers=adm).json()


def test_usuarios_e_categorias():
    adm = login(ADMIN)
    free = client.get("/api/users/without-account", headers=adm).json()[0]
    r = client.post("/api/users", headers=adm, json={"employeeId": free["id"], "email": free["email"], "role": "tecnico"})
    assert r.status_code == 201
    temp = r.json()["temporaryPassword"]
    assert client.post("/api/auth/login", json={"email": free["email"], "password": temp}).status_code == 200
    me_id = client.get("/api/auth/me", headers=adm).json()["user"]["id"]
    assert client.delete(f"/api/users/{me_id}", headers=adm).status_code == 409
    c = client.post("/api/categories", headers=adm, json={"name": "Telefonia", "icon": "phone"})
    assert c.status_code == 201 and c.json()["id"] == "telefonia"
    assert client.delete("/api/categories/hardware", headers=adm).status_code == 409
