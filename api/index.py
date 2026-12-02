"""
Vértice Help Desk — API (FastAPI + PostgreSQL).

Roda como função serverless na Vercel (todas as rotas /api/* caem aqui) e
localmente com:  uvicorn api.index:app --reload --port 8000

Variáveis de ambiente:
  DATABASE_URL  conexão Postgres (na Vercel use a URL do pooler do Supabase, porta 6543)
  SECRET_KEY    chave para assinar os tokens de login
"""
import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import time
import unicodedata
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

import psycopg
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from psycopg.rows import dict_row
from pydantic import BaseModel

DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql://postgres@localhost:5432/helpdesk")
SECRET_KEY = os.environ.get("SECRET_KEY", "dev-only-secret")
TOKEN_TTL = 60 * 60 * 12  # 12 horas
DEMO_PASSWORD = "demo1234"

app = FastAPI(title="Vértice Help Desk API", docs_url="/api/docs", openapi_url="/api/openapi.json")


class ApiError(Exception):
    def __init__(self, message: str, status: int = 400, field: Optional[str] = None):
        self.message, self.status, self.field = message, status, field


@app.exception_handler(ApiError)
async def api_error_handler(_: Request, exc: ApiError):
    # Formato que o front-end espera: { message, field? }
    return JSONResponse({"message": exc.message, "field": exc.field}, status_code=exc.status)


@app.exception_handler(HTTPException)
async def http_error_handler(_: Request, exc: HTTPException):
    return JSONResponse({"message": exc.detail}, status_code=exc.status_code)


# ---------------------------------------------------------------- banco

@contextmanager
def db():
    # prepare_threshold=None: compatível com o pooler do Supabase (modo transação)
    with psycopg.connect(DATABASE_URL, row_factory=dict_row, prepare_threshold=None, autocommit=False) as conn:
        yield conn


def camel(row: Optional[dict]) -> Optional[dict]:
    if row is None:
        return None
    out = {}
    for k, v in row.items():
        parts = k.split("_")
        key = parts[0] + "".join(p.title() for p in parts[1:])
        if isinstance(v, datetime):
            v = v.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
        elif hasattr(v, "isoformat"):
            v = v.isoformat()
        out[key] = v
    return {k: v for k, v in out.items() if v is not None}


def new_id(prefix: str) -> str:
    return f"{prefix}-{secrets.token_hex(5)}"


def now() -> datetime:
    return datetime.now(timezone.utc)


def normalize(text: str) -> str:
    return unicodedata.normalize("NFD", text).encode("ascii", "ignore").decode().lower()


def paginate(conn, sql: str, params: list, page: int, page_size: int, mapper):
    total = conn.execute(f"select count(*) as n from ({sql}) t", params).fetchone()["n"]
    total_pages = max(1, -(-total // page_size))
    page = min(max(1, page), total_pages)
    rows = conn.execute(f"{sql} limit %s offset %s", params + [page_size, (page - 1) * page_size]).fetchall()
    return {"items": [mapper(r) for r in rows], "total": total, "page": page, "pageSize": page_size, "totalPages": total_pages}


# ---------------------------------------------------------------- validação

def valid_cpf(value: str) -> bool:
    d = re.sub(r"\D", "", value or "")
    if len(d) != 11 or d == d[0] * 11:
        return False
    for n in (9, 10):
        s = sum(int(d[i]) * (n + 1 - i) for i in range(n))
        if (s * 10 % 11) % 10 != int(d[n]):
            return False
    return True


def valid_email(value: str) -> bool:
    return bool(re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$", (value or "").strip()))


def require(cond: bool, message: str, field: Optional[str] = None, status: int = 422):
    if not cond:
        raise ApiError(message, status, field)


# ---------------------------------------------------------------- autenticação

def hash_password(pw: str) -> str:
    salt = secrets.token_hex(16)
    return f"pbkdf2_sha256$210000${salt}${hashlib.pbkdf2_hmac('sha256', pw.encode(), salt.encode(), 210000, 32).hex()}"


def check_password(pw: str, stored: str) -> bool:
    try:
        _, it, salt, digest = stored.split("$")
        calc = hashlib.pbkdf2_hmac("sha256", pw.encode(), salt.encode(), int(it), 32).hex()
        return hmac.compare_digest(calc, digest)
    except ValueError:
        return False


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def make_token(user_id: str) -> str:
    body = _b64(json.dumps({"uid": user_id, "exp": int(time.time()) + TOKEN_TTL}).encode())
    sig = _b64(hmac.new(SECRET_KEY.encode(), body.encode(), hashlib.sha256).digest())
    return f"{body}.{sig}"


def read_token(token: str) -> Optional[str]:
    try:
        body, sig = token.split(".")
        expected = _b64(hmac.new(SECRET_KEY.encode(), body.encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(sig, expected):
            return None
        data = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
        return data["uid"] if data["exp"] > time.time() else None
    except (ValueError, KeyError):
        return None


class Session(BaseModel):
    id: str
    employeeId: str
    name: str
    email: str
    role: str
    title: str
    permissions: list[str]

    def can(self, perm: str) -> bool:
        return perm in self.permissions


def load_session(conn, user_id: str) -> Optional[Session]:
    row = conn.execute(
        """select u.id, u.employee_id, u.email, u.role, u.active, e.name, e.role as title
           from users u join employees e on e.id = u.employee_id where u.id = %s""",
        [user_id],
    ).fetchone()
    if not row or not row["active"]:
        return None
    perms = get_setting(conn, "permissions").get(row["role"], [])
    return Session(id=row["id"], employeeId=row["employee_id"], name=row["name"], email=row["email"],
                   role=row["role"], title=row["title"], permissions=perms)


def current_user(request: Request) -> Session:
    auth = request.headers.get("authorization", "")
    uid = read_token(auth[7:]) if auth.lower().startswith("bearer ") else None
    if not uid:
        raise ApiError("Sessão expirada. Entre novamente.", 401)
    with db() as conn:
        s = load_session(conn, uid)
    if not s:
        raise ApiError("Conta bloqueada ou removida.", 401)
    return s


def need(*perms: str):
    """Dependência que exige ao menos uma das permissões (controle de acesso por perfil)."""
    def dep(user: Session = Depends(current_user)) -> Session:
        if not any(user.can(p) for p in perms):
            raise ApiError("Seu perfil não tem acesso a este recurso.", 403)
        return user
    return dep


def get_setting(conn, key: str) -> Any:
    row = conn.execute("select value from settings where key = %s", [key]).fetchone()
    return row["value"] if row else {}


def notify(conn, title: str, description: str, link: Optional[str], audience: list[str], employee_id: Optional[str] = None, kind: str = "ticket"):
    conn.execute(
        "insert into notifications (id, title, description, link, kind, audience, employee_id) values (%s,%s,%s,%s,%s,%s,%s)",
        [new_id("ntf"), title, description, link, kind, audience, employee_id],
    )


# ================================================================= AUTH

class LoginIn(BaseModel):
    email: str
    password: str


def run_seed():
    seed = (Path(__file__).resolve().parent.parent / "database" / "seed.sql").read_text()
    with psycopg.connect(DATABASE_URL, prepare_threshold=None, autocommit=True) as conn:
        conn.execute(seed)


@app.post("/api/auth/login")
def login(body: LoginIn):
    # Banco recém-criado: carrega os dados de demonstração no primeiro acesso
    with db() as conn:
        empty = not conn.execute("select exists(select 1 from users) as e").fetchone()["e"]
    if empty:
        run_seed()
    with db() as conn:
        row = conn.execute("select id, active, password_hash from users where lower(email) = lower(%s)", [body.email.strip()]).fetchone()
        if not row or not check_password(body.password, row["password_hash"]):
            raise ApiError("E-mail ou senha incorretos.", 401)
        if not row["active"]:
            raise ApiError("Esta conta está bloqueada. Procure o administrador do sistema.", 403)
        conn.execute("update users set last_login_at = now() where id = %s", [row["id"]])
        session = load_session(conn, row["id"])
    return {"token": make_token(row["id"]), "user": session.model_dump()}


@app.get("/api/auth/me")
def me(user: Session = Depends(current_user)):
    return {"user": user.model_dump()}


class PasswordIn(BaseModel):
    current: str
    next: str


@app.put("/api/auth/password", status_code=204)
def change_password(body: PasswordIn, user: Session = Depends(current_user)):
    require(len(body.next) >= 8, "A nova senha precisa ter pelo menos 8 caracteres.", "next")
    with db() as conn:
        stored = conn.execute("select password_hash from users where id = %s", [user.id]).fetchone()["password_hash"]
        require(check_password(body.current, stored), "Senha atual incorreta.", "current", 401)
        conn.execute("update users set password_hash = %s, must_change_password = false where id = %s", [hash_password(body.next), user.id])


# ================================================================= DEPARTAMENTOS

DEPT_STATS = """
select d.*,
  (select count(*) from employees e where e.department_id = d.id)::int as employee_count,
  (select count(*) from employees e where e.department_id = d.id and e.status = 'ativo')::int as active_count,
  (select count(*) from tickets t where t.department_id = d.id and t.status in ('aberto','em_atendimento','em_analise'))::int as open_tickets
from departments d"""


class DepartmentIn(BaseModel):
    name: str
    code: str
    description: str = ""
    managerId: Optional[str] = None
    location: str
    icon: str = "building"


def validate_department(b: DepartmentIn):
    require(b.name.strip() != "", "Informe o nome do departamento.", "name")
    require(bool(re.match(r"^[A-Za-z]{2,5}$", b.code)), "Use de 2 a 5 letras na sigla.", "code")
    require(b.location.strip() != "", "Informe a localização.", "location")


@app.get("/api/departments")
def list_departments(_: Session = Depends(current_user)):
    with db() as conn:
        return [camel(r) for r in conn.execute(DEPT_STATS + " order by d.name").fetchall()]


@app.get("/api/departments/{dep_id}/employees")
def department_members(dep_id: str, _: Session = Depends(need("departments.manage", "employees.manage"))):
    with db() as conn:
        rows = conn.execute(EMP_SELECT + " where e.department_id = %s order by (e.id = d.manager_id) desc, e.name", [dep_id]).fetchall()
        return [employee_view(r) for r in rows]


@app.post("/api/departments", status_code=201)
def create_department(b: DepartmentIn, _: Session = Depends(need("departments.manage"))):
    validate_department(b)
    with db() as conn:
        require(not conn.execute("select 1 from departments where upper(code) = upper(%s)", [b.code]).fetchone(), "Já existe um departamento com esta sigla.", "code", 409)
        dep_id = new_id("dep")
        conn.execute("insert into departments (id, name, code, description, manager_id, location, icon) values (%s,%s,%s,%s,%s,%s,%s)",
                     [dep_id, b.name.strip(), b.code.upper(), b.description, b.managerId, b.location, b.icon])
        return camel(conn.execute(DEPT_STATS + " where d.id = %s", [dep_id]).fetchone())


@app.put("/api/departments/{dep_id}")
def update_department(dep_id: str, b: DepartmentIn, _: Session = Depends(need("departments.manage"))):
    validate_department(b)
    with db() as conn:
        require(not conn.execute("select 1 from departments where upper(code) = upper(%s) and id <> %s", [b.code, dep_id]).fetchone(), "Já existe um departamento com esta sigla.", "code", 409)
        n = conn.execute("update departments set name=%s, code=%s, description=%s, manager_id=%s, location=%s, icon=%s where id=%s",
                         [b.name.strip(), b.code.upper(), b.description, b.managerId, b.location, b.icon, dep_id]).rowcount
        require(n == 1, "Departamento não encontrado.", status=404)
        return camel(conn.execute(DEPT_STATS + " where d.id = %s", [dep_id]).fetchone())


@app.delete("/api/departments/{dep_id}", status_code=204)
def delete_department(dep_id: str, _: Session = Depends(need("departments.manage"))):
    with db() as conn:
        count = conn.execute("select count(*) as n from employees where department_id = %s", [dep_id]).fetchone()["n"]
        require(count == 0, f"Este departamento tem {count} funcionário(s). Transfira-os para outro setor antes de excluir.", status=409)
        used = conn.execute("select (select count(*) from tickets where department_id=%s) + (select count(*) from equipment where department_id=%s) as n", [dep_id, dep_id]).fetchone()["n"]
        require(used == 0, "Há chamados ou equipamentos ligados a este departamento. Ele não pode ser excluído.", status=409)
        conn.execute("delete from departments where id = %s", [dep_id])


# ================================================================= FUNCIONÁRIOS

EMP_SELECT = "select e.*, d.name as dep_name, d.code as dep_code, d.manager_id from employees e left join departments d on d.id = e.department_id"


def employee_view(r: dict) -> dict:
    out = camel({k: v for k, v in r.items() if k not in ("dep_name", "dep_code", "manager_id")})
    if r.get("dep_name"):
        out["department"] = {"id": r["department_id"], "name": r["dep_name"], "code": r["dep_code"]}
    return out


class EmployeeIn(BaseModel):
    name: str
    cpf: str
    email: str
    phone: str
    departmentId: str
    role: str
    admissionDate: str
    status: str
    avatarUrl: Optional[str] = None


def validate_employee(b: EmployeeIn):
    require(len(b.name.strip().split()) >= 2, "Informe nome e sobrenome.", "name")
    require(valid_cpf(b.cpf), "CPF inválido. Confira os dígitos.", "cpf")
    require(valid_email(b.email), "E-mail inválido.", "email")
    require(len(re.sub(r"\D", "", b.phone)) in (10, 11), "Telefone deve ter DDD e 8 ou 9 dígitos.", "phone")
    require(b.role.strip() != "", "Informe o cargo.", "role")
    require(b.status in ("ativo", "inativo"), "Situação inválida.", "status")
    require(b.admissionDate <= now().date().isoformat(), "A admissão não pode ser uma data futura.", "admissionDate")
    require(b.avatarUrl is None or len(b.avatarUrl) < 900_000, "Foto muito grande.", "avatarUrl")


def check_employee_unique(conn, b: EmployeeIn, ignore: str = ""):
    cpf = re.sub(r"\D", "", b.cpf)
    require(not conn.execute("select 1 from employees where regexp_replace(cpf,'\\D','','g') = %s and id <> %s", [cpf, ignore]).fetchone(), "Já existe um funcionário com este CPF.", "cpf", 409)
    require(not conn.execute("select 1 from employees where lower(email) = lower(%s) and id <> %s", [b.email, ignore]).fetchone(), "Este e-mail já está em uso por outro funcionário.", "email", 409)


@app.get("/api/employees")
def list_employees(request: Request, search: str = "", departmentId: str = "", status: str = "", page: int = 1, pageSize: int = 10, all: int = 0,
                   user: Session = Depends(current_user)):
    # Lista completa (selects, nomes) para a equipe; paginação/filtros para quem gerencia
    require(user.can("employees.manage") or user.can("tickets.view_all") or user.can("departments.manage"), "Seu perfil não tem acesso a este recurso.", status=403)
    where, params = ["true"], []
    if departmentId:
        where.append("e.department_id = %s"); params.append(departmentId)
    if status:
        where.append("e.status = %s"); params.append(status)
    if search.strip():
        q = f"%{normalize(search.strip())}%"
        digits = re.sub(r"\D", "", search)
        where.append("(unaccent_lower(e.name) like %s or lower(e.email) like %s or unaccent_lower(e.role) like %s"
                     + (" or regexp_replace(e.cpf,'\\D','','g') like %s)" if len(digits) >= 3 else ")"))
        params += [q, q, q] + ([f"%{digits}%"] if len(digits) >= 3 else [])
    sql = f"{EMP_SELECT} where {' and '.join(where)} order by e.name"
    with db() as conn:
        if all:
            return [employee_view(r) for r in conn.execute(sql, params).fetchall()]
        return paginate(conn, sql, params, page, min(pageSize, 100), employee_view)


@app.get("/api/employees/{emp_id}")
def get_employee(emp_id: str, user: Session = Depends(current_user)):
    require(emp_id == user.employeeId or user.can("employees.manage") or user.can("tickets.view_all"), "Seu perfil não tem acesso a este recurso.", status=403)
    with db() as conn:
        r = conn.execute(EMP_SELECT + " where e.id = %s", [emp_id]).fetchone()
        require(r is not None, "Funcionário não encontrado.", status=404)
        return employee_view(r)


@app.get("/api/technicians")
def technicians(_: Session = Depends(current_user)):
    with db() as conn:
        rows = conn.execute(EMP_SELECT + " join users u on u.employee_id = e.id where u.role = 'tecnico' and u.active order by e.name").fetchall()
        return [employee_view(r) for r in rows]


@app.post("/api/employees", status_code=201)
def create_employee(b: EmployeeIn, _: Session = Depends(need("employees.manage"))):
    validate_employee(b)
    with db() as conn:
        check_employee_unique(conn, b)
        emp_id = new_id("emp")
        conn.execute("insert into employees (id,name,cpf,email,phone,department_id,role,admission_date,status,avatar_url) values (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
                     [emp_id, b.name.strip(), b.cpf, b.email.strip(), b.phone, b.departmentId, b.role.strip(), b.admissionDate, b.status, b.avatarUrl])
        return employee_view(conn.execute(EMP_SELECT + " where e.id = %s", [emp_id]).fetchone())


@app.put("/api/employees/{emp_id}")
def update_employee(emp_id: str, b: EmployeeIn, user: Session = Depends(current_user)):
    # O próprio funcionário pode atualizar o telefone no perfil; o resto exige permissão
    validate_employee(b)
    with db() as conn:
        if not user.can("employees.manage"):
            require(emp_id == user.employeeId, "Seu perfil não tem acesso a este recurso.", status=403)
            conn.execute("update employees set phone = %s where id = %s", [b.phone, emp_id])
        else:
            check_employee_unique(conn, b, emp_id)
            n = conn.execute("update employees set name=%s,cpf=%s,email=%s,phone=%s,department_id=%s,role=%s,admission_date=%s,status=%s,avatar_url=%s where id=%s",
                             [b.name.strip(), b.cpf, b.email.strip(), b.phone, b.departmentId, b.role.strip(), b.admissionDate, b.status, b.avatarUrl, emp_id]).rowcount
            require(n == 1, "Funcionário não encontrado.", status=404)
        return employee_view(conn.execute(EMP_SELECT + " where e.id = %s", [emp_id]).fetchone())


@app.delete("/api/employees/{emp_id}", status_code=204)
def delete_employee(emp_id: str, _: Session = Depends(need("employees.manage"))):
    with db() as conn:
        require(not conn.execute("select 1 from users where employee_id = %s", [emp_id]).fetchone(), "Este colaborador tem uma conta de acesso. Exclua ou bloqueie a conta em Usuários antes.", status=409)
        require(not conn.execute("select 1 from departments where manager_id = %s", [emp_id]).fetchone(), "Este colaborador é responsável por um departamento. Troque o responsável antes de excluir.", status=409)
        conn.execute("delete from employees where id = %s", [emp_id])


# ================================================================= EQUIPAMENTOS

EQ_SELECT = """select q.*, d.name as dep_name, d.code as dep_code, r.name as resp_name, r.role as resp_role, r.avatar_url as resp_avatar
from equipment q left join departments d on d.id = q.department_id left join employees r on r.id = q.responsible_id"""


def equipment_view(r: dict) -> dict:
    out = camel({k: v for k, v in r.items() if not k.startswith(("dep_", "resp_"))})
    if r.get("dep_name"):
        out["department"] = {"id": r["department_id"], "name": r["dep_name"], "code": r["dep_code"]}
    if r.get("resp_name"):
        out["responsible"] = camel({"id": r["responsible_id"], "name": r["resp_name"], "role": r["resp_role"], "avatar_url": r["resp_avatar"]})
    return out


class EquipmentIn(BaseModel):
    name: str
    assetTag: str
    category: str
    brand: str
    model: str
    responsibleId: Optional[str] = None
    departmentId: str
    condition: str
    acquiredAt: str
    notes: Optional[str] = None


def validate_equipment(b: EquipmentIn):
    for field, label in (("name", "o nome"), ("brand", "a marca"), ("model", "o modelo"), ("departmentId", "o departamento")):
        require(getattr(b, field).strip() != "", f"Informe {label}.", field)
    require(bool(re.match(r"^PAT-\d{5}$", b.assetTag)), "Use o formato PAT-00000.", "assetTag")
    require(b.condition in ("novo", "bom", "regular", "ruim", "manutencao"), "Estado inválido.", "condition")


@app.get("/api/equipment/summary")
def equipment_summary(_: Session = Depends(current_user)):
    with db() as conn:
        return conn.execute("""select count(*)::int as total, count(responsible_id)::int as "inUse",
            count(*) filter (where condition='manutencao')::int as maintenance,
            count(*) filter (where condition in ('ruim','regular'))::int as attention from equipment""").fetchone()


@app.get("/api/equipment/next-tag")
def equipment_next_tag(_: Session = Depends(current_user)):
    with db() as conn:
        n = conn.execute("select coalesce(max(substring(asset_tag from 5)::int), 0) + 1 as n from equipment where asset_tag ~ '^PAT-\\d+$'").fetchone()["n"]
        return {"assetTag": f"PAT-{n:05d}"}


@app.get("/api/equipment")
def list_equipment(search: str = "", category: str = "", condition: str = "", departmentId: str = "", page: int = 1, pageSize: int = 10, all: int = 0,
                   _: Session = Depends(current_user)):
    where, params = ["true"], []
    for col, val in (("q.category", category), ("q.condition", condition), ("q.department_id", departmentId)):
        if val:
            where.append(f"{col} = %s"); params.append(val)
    if search.strip():
        where.append("unaccent_lower(q.name || ' ' || q.asset_tag || ' ' || q.brand || ' ' || q.model || ' ' || coalesce(r.name,'')) like %s")
        params.append(f"%{normalize(search.strip())}%")
    sql = f"{EQ_SELECT} where {' and '.join(where)} order by q.asset_tag"
    with db() as conn:
        if all:
            return [equipment_view(r) for r in conn.execute(sql, params).fetchall()]
        return paginate(conn, sql, params, page, min(pageSize, 100), equipment_view)


@app.post("/api/equipment", status_code=201)
def create_equipment(b: EquipmentIn, _: Session = Depends(need("equipment.manage"))):
    validate_equipment(b)
    with db() as conn:
        require(not conn.execute("select 1 from equipment where asset_tag = %s", [b.assetTag]).fetchone(), "Este número de patrimônio já está cadastrado.", "assetTag", 409)
        eq_id = new_id("eqp")
        conn.execute("insert into equipment (id,name,asset_tag,category,brand,model,responsible_id,department_id,condition,acquired_at,notes) values (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
                     [eq_id, b.name.strip(), b.assetTag, b.category, b.brand, b.model, b.responsibleId, b.departmentId, b.condition, b.acquiredAt, b.notes])
        return equipment_view(conn.execute(EQ_SELECT + " where q.id = %s", [eq_id]).fetchone())


@app.put("/api/equipment/{eq_id}")
def update_equipment(eq_id: str, b: EquipmentIn, _: Session = Depends(need("equipment.manage"))):
    validate_equipment(b)
    with db() as conn:
        require(not conn.execute("select 1 from equipment where asset_tag = %s and id <> %s", [b.assetTag, eq_id]).fetchone(), "Este número de patrimônio já está cadastrado.", "assetTag", 409)
        n = conn.execute("update equipment set name=%s,asset_tag=%s,category=%s,brand=%s,model=%s,responsible_id=%s,department_id=%s,condition=%s,acquired_at=%s,notes=%s where id=%s",
                         [b.name.strip(), b.assetTag, b.category, b.brand, b.model, b.responsibleId, b.departmentId, b.condition, b.acquiredAt, b.notes, eq_id]).rowcount
        require(n == 1, "Equipamento não encontrado.", status=404)
        return equipment_view(conn.execute(EQ_SELECT + " where q.id = %s", [eq_id]).fetchone())


@app.delete("/api/equipment/{eq_id}", status_code=204)
def delete_equipment(eq_id: str, _: Session = Depends(need("equipment.manage"))):
    with db() as conn:
        active = conn.execute("select count(*) as n from tickets where equipment_id = %s and status in ('aberto','em_atendimento','em_analise')", [eq_id]).fetchone()["n"]
        require(active == 0, f"Há {active} chamado(s) em andamento para este equipamento. Encerre-os antes de excluir.", status=409)
        conn.execute("delete from equipment where id = %s", [eq_id])


# ================================================================= CATEGORIAS

class CategoryIn(BaseModel):
    name: str
    description: str = ""
    icon: str = "help"
    active: bool = True


@app.get("/api/categories")
def list_categories(_: Session = Depends(current_user)):
    with db() as conn:
        return [camel(r) for r in conn.execute(
            "select c.*, (select count(*) from tickets t where t.category = c.id)::int as ticket_count from categories c order by c.name").fetchall()]


def check_category_name(conn, b: CategoryIn, ignore: str = ""):
    require(len(b.name.strip()) >= 3, "Use pelo menos 3 caracteres no nome.", "name")
    require(not conn.execute("select 1 from categories where unaccent_lower(name) = %s and id <> %s", [normalize(b.name.strip()), ignore]).fetchone(), "Já existe uma categoria com este nome.", "name", 409)


@app.post("/api/categories", status_code=201)
def create_category(b: CategoryIn, _: Session = Depends(need("categories.manage"))):
    with db() as conn:
        check_category_name(conn, b)
        cat_id = re.sub(r"[^a-z0-9]+", "-", normalize(b.name.strip())).strip("-")[:30] or new_id("cat")
        require(not conn.execute("select 1 from categories where id = %s", [cat_id]).fetchone(), "Já existe uma categoria com este nome.", "name", 409)
        conn.execute("insert into categories (id,name,description,icon,active) values (%s,%s,%s,%s,%s)", [cat_id, b.name.strip(), b.description, b.icon, b.active])
        return camel(conn.execute("select * from categories where id = %s", [cat_id]).fetchone())


@app.put("/api/categories/{cat_id}")
def update_category(cat_id: str, b: CategoryIn, _: Session = Depends(need("categories.manage"))):
    with db() as conn:
        check_category_name(conn, b, cat_id)
        n = conn.execute("update categories set name=%s, description=%s, icon=%s, active=%s where id=%s", [b.name.strip(), b.description, b.icon, b.active, cat_id]).rowcount
        require(n == 1, "Categoria não encontrada.", status=404)
        return camel(conn.execute("select * from categories where id = %s", [cat_id]).fetchone())


@app.delete("/api/categories/{cat_id}", status_code=204)
def delete_category(cat_id: str, _: Session = Depends(need("categories.manage"))):
    with db() as conn:
        count = conn.execute("select count(*) as n from tickets where category = %s", [cat_id]).fetchone()["n"]
        require(count == 0, f"Há {count} chamados nesta categoria. Desative-a para que não apareça em novos chamados.", status=409)
        conn.execute("delete from categories where id = %s", [cat_id])


# ================================================================= CHAMADOS

TICKET_SELECT = """select t.*,
  rq.name as rq_name, rq.role as rq_role, rq.avatar_url as rq_avatar,
  tc.name as tc_name, tc.role as tc_role, tc.avatar_url as tc_avatar,
  d.name as dep_name, d.code as dep_code, q.name as eq_name, q.asset_tag as eq_tag
from tickets t
left join employees rq on rq.id = t.requester_id
left join employees tc on tc.id = t.technician_id
left join departments d on d.id = t.department_id
left join equipment q on q.id = t.equipment_id"""

ACTIVE = ("aberto", "em_atendimento", "em_analise")
TRANSITIONS = {
    "aberto": ["em_atendimento", "em_analise"],
    "em_atendimento": ["em_analise", "resolvido"],
    "em_analise": ["em_atendimento", "resolvido"],
    "resolvido": ["em_atendimento", "encerrado"],
    "encerrado": [],
}
STATUS_LABEL = {"aberto": "Aberto", "em_atendimento": "Em atendimento", "em_analise": "Analisando", "resolvido": "Resolvido", "encerrado": "Encerrado"}
PRIORITY_ORDER = "array_position(array['baixa','media','alta','urgente'], t.priority)"


def ticket_view(r: dict, events: Optional[list] = None) -> dict:
    extra = ("rq_", "tc_", "dep_", "eq_")
    out = camel({k: v for k, v in r.items() if not k.startswith(extra)})
    out["attachments"] = r["attachments"] or []
    out["timeline"] = events or []
    if r.get("rq_name"):
        out["requester"] = camel({"id": r["requester_id"], "name": r["rq_name"], "role": r["rq_role"], "avatar_url": r["rq_avatar"]})
    if r.get("tc_name"):
        out["technician"] = camel({"id": r["technician_id"], "name": r["tc_name"], "role": r["tc_role"], "avatar_url": r["tc_avatar"]})
    if r.get("dep_name"):
        out["department"] = {"id": r["department_id"], "name": r["dep_name"], "code": r["dep_code"]}
    if r.get("eq_name"):
        out["equipment"] = {"id": r["equipment_id"], "name": r["eq_name"], "assetTag": r["eq_tag"]}
    return out


def ticket_filters(user: Session, search="", status="", priority="", category="", requesterId="", technicianId="", departmentId=""):
    where, params = ["true"], []
    if not user.can("tickets.view_all"):  # funcionário só enxerga os próprios chamados
        where.append("t.requester_id = %s"); params.append(user.employeeId)
    if status == "ativos":
        where.append("t.status in ('aberto','em_atendimento','em_analise')")
    elif status:
        where.append("t.status = %s"); params.append(status)
    for col, val in (("t.priority", priority), ("t.category", category), ("t.requester_id", requesterId), ("t.technician_id", technicianId), ("t.department_id", departmentId)):
        if val:
            where.append(f"{col} = %s"); params.append(val)
    if search.strip():
        where.append("unaccent_lower(t.number || ' ' || t.title || ' ' || coalesce(rq.name,'')) like %s")
        params.append(f"%{normalize(search.strip())}%")
    return " and ".join(where), params


@app.get("/api/tickets")
def list_tickets(search: str = "", status: str = "", priority: str = "", category: str = "", requesterId: str = "", technicianId: str = "", departmentId: str = "",
                 sort: str = "recentes", page: int = 1, pageSize: int = 10, all: int = 0, user: Session = Depends(current_user)):
    where, params = ticket_filters(user, search, status, priority, category, requesterId, technicianId, departmentId)
    order = {"antigos": "t.created_at asc", "prioridade": f"{PRIORITY_ORDER} desc, t.created_at desc"}.get(sort, "t.created_at desc")
    sql = f"{TICKET_SELECT} where {where} order by {order}"
    with db() as conn:
        if all:
            return [ticket_view(r) for r in conn.execute(sql, params).fetchall()]
        return paginate(conn, sql, params, page, min(pageSize, 100), ticket_view)


@app.get("/api/tickets/counts")
def ticket_counts(search: str = "", priority: str = "", category: str = "", requesterId: str = "", technicianId: str = "", departmentId: str = "",
                  user: Session = Depends(current_user)):
    where, params = ticket_filters(user, search, "", priority, category, requesterId, technicianId, departmentId)
    with db() as conn:
        rows = conn.execute(f"select t.status, count(*)::int as n from tickets t left join employees rq on rq.id = t.requester_id where {where} group by t.status", params).fetchall()
    out = {s: 0 for s in STATUS_LABEL}
    out.update({r["status"]: r["n"] for r in rows})
    out["todos"] = sum(r["n"] for r in rows)
    return out


@app.get("/api/tickets/activity")
def ticket_activity(limit: int = 8, _: Session = Depends(need("tickets.view_all"))):
    with db() as conn:
        rows = conn.execute("""
            select e.*, t.number as ticket_number, t.title as ticket_title, coalesce(a.name, 'Sistema') as author_name
            from ticket_events e join tickets t on t.id = e.ticket_id left join employees a on a.id = e.author_id
            where not (e.type = 'status_changed' and exists (
              select 1 from ticket_events o where o.ticket_id = e.ticket_id and o.type <> 'status_changed' and o.created_at = e.created_at))
            order by e.created_at desc limit %s""", [min(limit, 50)]).fetchall()
    return [{**event_view(r), "ticketId": r["ticket_id"], "ticketNumber": r["ticket_number"], "ticketTitle": r["ticket_title"], "authorName": r["author_name"]} for r in rows]


def event_view(r: dict) -> dict:
    out = camel({k: r[k] for k in ("id", "type", "author_id", "created_at", "message") if k in r})
    if r.get("from_value"):
        out["from"] = r["from_value"]
    if r.get("to_value"):
        out["to"] = r["to_value"]
    for k in ("author_name", "to_name"):
        if r.get(k):
            out[camel({k: 1}).popitem()[0]] = r[k]
    return out


def load_ticket(conn, ticket_id: str, user: Session) -> dict:
    r = conn.execute(TICKET_SELECT + " where t.id = %s", [ticket_id]).fetchone()
    require(r is not None, "Chamado não encontrado.", status=404)
    require(user.can("tickets.view_all") or r["requester_id"] == user.employeeId, "Seu perfil não tem acesso a este chamado.", status=403)
    events = conn.execute("""select e.*, a.name as author_name, tn.name as to_name from ticket_events e
        left join employees a on a.id = e.author_id left join employees tn on tn.id = e.to_value
        where e.ticket_id = %s order by e.created_at, e.id""", [ticket_id]).fetchall()
    return ticket_view(r, [event_view(e) for e in events])


def add_event(conn, ticket_id: str, type_: str, author: str, message=None, from_=None, to=None):
    conn.execute("insert into ticket_events (id,ticket_id,type,author_id,message,from_value,to_value,created_at) values (%s,%s,%s,%s,%s,%s,%s, clock_timestamp())",
                 [new_id("ev"), ticket_id, type_, author, message, from_, to])


@app.get("/api/tickets/{ticket_id}")
def get_ticket(ticket_id: str, user: Session = Depends(current_user)):
    with db() as conn:
        return load_ticket(conn, ticket_id, user)


class TicketIn(BaseModel):
    title: str
    description: str
    category: str
    priority: str
    departmentId: str
    equipmentId: Optional[str] = None
    attachments: list[dict] = []


@app.post("/api/tickets", status_code=201)
def create_ticket(b: TicketIn, user: Session = Depends(need("tickets.create"))):
    require(len(b.title.strip()) >= 8, "Use pelo menos 8 caracteres no título.", "title")
    require(len(b.description.strip()) >= 20, "Detalhe um pouco mais a descrição (mínimo de 20 caracteres).", "description")
    require(b.priority in ("baixa", "media", "alta", "urgente"), "Prioridade inválida.", "priority")
    require(len(b.attachments) <= 4, "Envie no máximo 4 anexos.", "attachments")
    with db() as conn:
        require(bool(conn.execute("select 1 from categories where id = %s and active", [b.category]).fetchone()), "Selecione uma categoria válida.", "category")
        # Número único sequencial por ano: CH-AAAA-NNNN (lock evita dois chamados com o mesmo número)
        conn.execute("lock table tickets in share row exclusive mode")
        seq = conn.execute("select coalesce(max(split_part(number,'-',3)::int), 0) + 1 as n from tickets").fetchone()["n"]
        tid, number = new_id("tkt"), f"CH-{now().year}-{seq:04d}"
        conn.execute("""insert into tickets (id,number,title,description,requester_id,department_id,equipment_id,category,priority,status,attachments)
                        values (%s,%s,%s,%s,%s,%s,%s,%s,%s,'aberto',%s)""",
                     [tid, number, b.title.strip(), b.description.strip(), user.employeeId, b.departmentId, b.equipmentId, b.category, b.priority, json.dumps(b.attachments)])
        add_event(conn, tid, "created", user.employeeId, "Chamado registrado pelo solicitante.")
        notify(conn, f"Novo chamado {number}", f"{user.name}: {b.title.strip()}", f"/chamados/{tid}", ["admin", "tecnico"])
        return load_ticket(conn, tid, user)


def mutable_ticket(conn, ticket_id: str, user: Session) -> dict:
    t = conn.execute("select * from tickets where id = %s for update", [ticket_id]).fetchone()
    require(t is not None, "Chamado não encontrado.", status=404)
    require(t["status"] != "encerrado", "Este chamado já foi encerrado e não aceita alterações.", status=409)
    return t


def finish(conn, t: dict, user: Session) -> dict:
    conn.execute("update tickets set updated_at = now() where id = %s", [t["id"]])
    if user.employeeId != t["requester_id"] and t["requester_id"]:
        status = conn.execute("select status from tickets where id = %s", [t["id"]]).fetchone()["status"]
        notify(conn, f"Atualização em {t['number']}", f"{t['title']} — {STATUS_LABEL[status]}", f"/chamados/{t['id']}",
               ["funcionario", "tecnico", "admin"], t["requester_id"])
    return load_ticket(conn, t["id"], user)


def can_work(t: dict, user: Session) -> bool:
    return user.can("tickets.attend") and (t["technician_id"] == user.employeeId or user.role == "admin")


@app.post("/api/tickets/{ticket_id}/assume")
def assume_ticket(ticket_id: str, user: Session = Depends(need("tickets.attend"))):
    with db() as conn:
        t = mutable_ticket(conn, ticket_id, user)
        require(t["technician_id"] != user.employeeId, "Você já é o responsável por este chamado.", status=409)
        add_event(conn, ticket_id, "assigned", user.employeeId, "Atendimento transferido para este técnico." if t["technician_id"] else "Atendimento assumido.")
        conn.execute("update tickets set technician_id = %s, first_response_at = coalesce(first_response_at, now()) where id = %s", [user.employeeId, ticket_id])
        if t["status"] == "aberto":
            add_event(conn, ticket_id, "status_changed", user.employeeId, from_="aberto", to="em_atendimento")
            conn.execute("update tickets set status = 'em_atendimento' where id = %s", [ticket_id])
        return finish(conn, t, user)


class AssignIn(BaseModel):
    technicianId: str


@app.post("/api/tickets/{ticket_id}/assign")
def assign_ticket(ticket_id: str, b: AssignIn, user: Session = Depends(current_user)):
    require(user.role == "admin", "Somente administradores atribuem chamados a outros técnicos.", status=403)
    with db() as conn:
        tech = conn.execute("select e.name from users u join employees e on e.id = u.employee_id where u.employee_id = %s and u.role = 'tecnico' and u.active", [b.technicianId]).fetchone()
        require(tech is not None, "Selecione um técnico com conta ativa.")
        t = mutable_ticket(conn, ticket_id, user)
        require(t["technician_id"] != b.technicianId, "Este técnico já é o responsável pelo chamado.", status=409)
        add_event(conn, ticket_id, "assigned", user.employeeId, f"Chamado atribuído a {tech['name']}.", to=b.technicianId)
        conn.execute("update tickets set technician_id = %s, first_response_at = coalesce(first_response_at, now()) where id = %s", [b.technicianId, ticket_id])
        if t["status"] == "aberto":
            add_event(conn, ticket_id, "status_changed", user.employeeId, from_="aberto", to="em_atendimento")
            conn.execute("update tickets set status = 'em_atendimento' where id = %s", [ticket_id])
        notify(conn, f"Chamado {t['number']} atribuído a você", t["title"], f"/chamados/{ticket_id}", ["tecnico", "admin"], b.technicianId)
        return finish(conn, t, user)


class StatusIn(BaseModel):
    status: str
    note: Optional[str] = None


@app.patch("/api/tickets/{ticket_id}/status")
def change_status(ticket_id: str, b: StatusIn, user: Session = Depends(current_user)):
    with db() as conn:
        t = mutable_ticket(conn, ticket_id, user)
        require(can_work(t, user) and t["technician_id"], "Somente o técnico responsável pode alterar o status.", status=403)
        require(b.status in TRANSITIONS.get(t["status"], []),
                f'Não é possível mudar de "{STATUS_LABEL[t["status"]]}" para "{STATUS_LABEL.get(b.status, b.status)}".', status=409)
        require(b.status not in ("resolvido", "encerrado") or t["solution"], "Informe a solução aplicada antes de marcar como resolvido.")
        add_event(conn, ticket_id, "status_changed", user.employeeId, (b.note or "").strip() or None, t["status"], b.status)
        reopened = t["status"] == "resolvido" and b.status != "encerrado"
        conn.execute(f"update tickets set status = %s{', resolved_at = null' if reopened else ''} where id = %s", [b.status, ticket_id])
        return finish(conn, t, user)


class TextIn(BaseModel):
    text: str


@app.post("/api/tickets/{ticket_id}/comments")
def add_comment(ticket_id: str, b: TextIn, user: Session = Depends(current_user)):
    require(len(b.text.strip()) >= 3, "Escreva a observação antes de enviar.")
    with db() as conn:
        t = mutable_ticket(conn, ticket_id, user)
        require(user.can("tickets.attend") or t["requester_id"] == user.employeeId, "Seu perfil não pode comentar neste chamado.", status=403)
        add_event(conn, ticket_id, "comment", user.employeeId, b.text.strip())
        return finish(conn, t, user)


@app.put("/api/tickets/{ticket_id}/diagnosis")
def save_diagnosis(ticket_id: str, b: TextIn, user: Session = Depends(current_user)):
    require(len(b.text.strip()) >= 10, "Descreva o diagnóstico com pelo menos 10 caracteres.")
    with db() as conn:
        t = mutable_ticket(conn, ticket_id, user)
        require(can_work(t, user) and t["technician_id"], "Somente o técnico responsável registra o diagnóstico.", status=403)
        conn.execute("update tickets set diagnosis = %s where id = %s", [b.text.strip(), ticket_id])
        add_event(conn, ticket_id, "diagnosis", user.employeeId, b.text.strip())
        return finish(conn, t, user)


@app.put("/api/tickets/{ticket_id}/solution")
def save_solution(ticket_id: str, b: TextIn, user: Session = Depends(current_user)):
    require(len(b.text.strip()) >= 10, "Descreva a solução com pelo menos 10 caracteres.")
    with db() as conn:
        t = mutable_ticket(conn, ticket_id, user)
        require(can_work(t, user) and t["technician_id"], "Somente o técnico responsável registra a solução.", status=403)
        conn.execute("update tickets set solution = %s where id = %s", [b.text.strip(), ticket_id])
        add_event(conn, ticket_id, "solution", user.employeeId, b.text.strip())
        if t["status"] != "resolvido":
            add_event(conn, ticket_id, "status_changed", user.employeeId, from_=t["status"], to="resolvido")
            conn.execute("update tickets set status = 'resolvido', resolved_at = now() where id = %s", [ticket_id])
        return finish(conn, t, user)


@app.post("/api/tickets/{ticket_id}/close")
def close_ticket(ticket_id: str, user: Session = Depends(current_user)):
    with db() as conn:
        t = mutable_ticket(conn, ticket_id, user)
        require(can_work(t, user), "Somente o técnico responsável encerra o atendimento.", status=403)
        require(bool(t["solution"]), "Registre a solução aplicada antes de encerrar o atendimento.")
        add_event(conn, ticket_id, "closed", user.employeeId, "Atendimento encerrado.")
        conn.execute("update tickets set status = 'encerrado', closed_at = now(), resolved_at = coalesce(resolved_at, now()) where id = %s", [ticket_id])
        return finish(conn, t, user)


# ================================================================= NOTIFICAÇÕES

@app.get("/api/notifications")
def list_notifications(user: Session = Depends(current_user)):
    with db() as conn:
        rows = conn.execute("""select * from notifications where %s = any(audience) and (employee_id is null or employee_id = %s)
                               order by created_at desc limit 30""", [user.role, user.employeeId]).fetchall()
    return [camel(r) for r in rows]


@app.patch("/api/notifications/{ntf_id}", status_code=204)
def read_notification(ntf_id: str, user: Session = Depends(current_user)):
    with db() as conn:
        conn.execute("update notifications set read = true where id = %s and %s = any(audience)", [ntf_id, user.role])


@app.post("/api/notifications/read-all", status_code=204)
def read_all_notifications(user: Session = Depends(current_user)):
    with db() as conn:
        conn.execute("update notifications set read = true where %s = any(audience) and (employee_id is null or employee_id = %s)", [user.role, user.employeeId])


# ================================================================= USUÁRIOS

USER_SELECT = """select u.id, u.employee_id, u.email, u.role, u.active, u.must_change_password, u.last_login_at, u.created_at,
  e.name as emp_name, e.role as emp_role, e.avatar_url as emp_avatar, e.status as emp_status, d.name as emp_dep
from users u left join employees e on e.id = u.employee_id left join departments d on d.id = e.department_id"""


def user_view(r: dict) -> dict:
    out = camel({k: v for k, v in r.items() if not k.startswith("emp_")})
    if r.get("emp_name"):
        out["employee"] = camel({"id": r["employee_id"], "name": r["emp_name"], "role": r["emp_role"], "avatar_url": r["emp_avatar"],
                                 "status": r["emp_status"], "department_name": r["emp_dep"]})
    return out


@app.get("/api/users")
def list_users(search: str = "", role: str = "", _: Session = Depends(need("users.manage"))):
    where, params = ["true"], []
    if role:
        where.append("u.role = %s"); params.append(role)
    if search.strip():
        where.append("unaccent_lower(coalesce(e.name,'') || ' ' || u.email) like %s"); params.append(f"%{normalize(search.strip())}%")
    with db() as conn:
        return [user_view(r) for r in conn.execute(f"{USER_SELECT} where {' and '.join(where)} order by e.name", params).fetchall()]


@app.get("/api/users/without-account")
def employees_without_account(_: Session = Depends(need("users.manage"))):
    with db() as conn:
        return conn.execute("""select id, name, email from employees e where status = 'ativo'
                               and not exists (select 1 from users u where u.employee_id = e.id) order by name""").fetchall()


class UserIn(BaseModel):
    employeeId: str
    email: str
    role: str
    active: bool = True


@app.post("/api/users", status_code=201)
def create_user(b: UserIn, _: Session = Depends(need("users.manage"))):
    require(valid_email(b.email), "Informe um e-mail de login válido.", "email")
    require(b.role in ("admin", "tecnico", "funcionario"), "Selecione o perfil de acesso.", "role")
    with db() as conn:
        require(bool(conn.execute("select 1 from employees where id = %s", [b.employeeId]).fetchone()), "Selecione o funcionário.", "employeeId")
        require(not conn.execute("select 1 from users where employee_id = %s", [b.employeeId]).fetchone(), "Este funcionário já tem uma conta.", "employeeId", 409)
        require(not conn.execute("select 1 from users where lower(email) = lower(%s)", [b.email]).fetchone(), "Este e-mail já é login de outra conta.", "email", 409)
        temp = secrets.token_urlsafe(6)
        uid = new_id("usr")
        conn.execute("insert into users (id,employee_id,email,role,active,password_hash,must_change_password) values (%s,%s,%s,%s,%s,%s,true)",
                     [uid, b.employeeId, b.email.strip(), b.role, b.active, hash_password(temp)])
        return {"user": user_view(conn.execute(USER_SELECT + " where u.id = %s", [uid]).fetchone()), "temporaryPassword": temp}


class UserPatch(BaseModel):
    email: Optional[str] = None
    role: Optional[str] = None
    active: Optional[bool] = None


def ensure_other_admin(conn, uid: str):
    others = conn.execute("select count(*) as n from users where role = 'admin' and active and id <> %s", [uid]).fetchone()["n"]
    require(others > 0, "O sistema precisa de pelo menos um administrador ativo.", status=409)


@app.patch("/api/users/{uid}")
def update_user(uid: str, b: UserPatch, me_: Session = Depends(need("users.manage"))):
    with db() as conn:
        cur = conn.execute("select * from users where id = %s", [uid]).fetchone()
        require(cur is not None, "Conta não encontrada.", status=404)
        if uid == me_.id:
            require(b.role in (None, cur["role"]) and b.active in (None, True), "Você não pode alterar o próprio perfil nem bloquear a própria conta.", status=409)
        if cur["role"] == "admin" and cur["active"] and ((b.role and b.role != "admin") or b.active is False):
            ensure_other_admin(conn, uid)
        if b.email is not None:
            require(valid_email(b.email), "E-mail de login inválido.", "email")
            require(not conn.execute("select 1 from users where lower(email) = lower(%s) and id <> %s", [b.email, uid]).fetchone(), "Este e-mail já é login de outra conta.", "email", 409)
        conn.execute("update users set email = coalesce(%s, email), role = coalesce(%s, role), active = coalesce(%s, active) where id = %s",
                     [b.email, b.role, b.active, uid])
        return user_view(conn.execute(USER_SELECT + " where u.id = %s", [uid]).fetchone())


@app.post("/api/users/{uid}/reset-password")
def reset_password(uid: str, _: Session = Depends(need("users.manage"))):
    temp = secrets.token_urlsafe(6)
    with db() as conn:
        n = conn.execute("update users set password_hash = %s, must_change_password = true where id = %s", [hash_password(temp), uid]).rowcount
        require(n == 1, "Conta não encontrada.", status=404)
    return {"temporaryPassword": temp}


@app.delete("/api/users/{uid}", status_code=204)
def delete_user(uid: str, me_: Session = Depends(need("users.manage"))):
    require(uid != me_.id, "Você não pode excluir a própria conta.", status=409)
    with db() as conn:
        cur = conn.execute("select role, active from users where id = %s", [uid]).fetchone()
        require(cur is not None, "Conta não encontrada.", status=404)
        if cur["role"] == "admin" and cur["active"]:
            ensure_other_admin(conn, uid)
        conn.execute("delete from users where id = %s", [uid])


# ================================================================= CONFIGURAÇÕES

@app.get("/api/settings/permissions")
def get_permissions(_: Session = Depends(current_user)):
    with db() as conn:
        return get_setting(conn, "permissions")


@app.put("/api/settings/permissions")
def save_permissions(b: dict[str, list[str]], _: Session = Depends(need("settings.manage"))):
    require(set(b) == {"admin", "tecnico", "funcionario"}, "Informe as permissões dos três perfis.")
    require("settings.manage" in b["admin"], "O perfil Administrador precisa manter acesso às configurações.")
    with db() as conn:
        conn.execute("update settings set value = %s where key = 'permissions'", [json.dumps(b)])
    return b


@app.get("/api/settings/company")
def get_company(_: Session = Depends(current_user)):
    with db() as conn:
        return get_setting(conn, "company")


@app.put("/api/settings/company")
def save_company(b: dict[str, str], _: Session = Depends(need("settings.manage"))):
    for k in ("legalName", "tradeName", "cnpj", "email", "phone", "address", "city"):
        require(bool((b.get(k) or "").strip()), "Preencha todos os dados da empresa.", k)
    require(valid_email(b["email"]), "E-mail inválido.", "email")
    with db() as conn:
        conn.execute("update settings set value = %s where key = 'company'", [json.dumps(b)])
    return b


@app.post("/api/settings/reset-demo", status_code=204)
def reset_demo(_: Session = Depends(need("settings.manage"))):
    run_seed()


# ================================================================= BUSCA

@app.get("/api/search")
def search(q: str = "", user: Session = Depends(current_user)):
    term = normalize(q.strip())
    if len(term) < 2:
        return []
    like = f"%{term}%"
    out = []
    with db() as conn:
        where, params = ticket_filters(user)
        for r in conn.execute(f"{TICKET_SELECT} where {where} and unaccent_lower(t.number || ' ' || t.title || ' ' || coalesce(rq.name,'')) like %s order by t.created_at desc limit 5", params + [like]):
            out.append({"id": r["id"], "group": "Chamados", "title": r["title"], "meta": r["number"], "subtitle": r["rq_name"] or "", "href": f"/chamados/{r['id']}"})
        if user.can("employees.manage"):
            for r in conn.execute(EMP_SELECT + " where unaccent_lower(e.name || ' ' || e.email || ' ' || e.role) like %s order by e.name limit 4", [like]):
                out.append({"id": r["id"], "group": "Funcionários", "title": r["name"], "subtitle": f"{r['role']}, {r['dep_name']}", "href": f"/funcionarios?ver={r['id']}"})
        if user.can("equipment.view"):
            for r in conn.execute("select * from equipment where unaccent_lower(name || ' ' || asset_tag || ' ' || brand || ' ' || model) like %s order by asset_tag limit 4", [like]):
                out.append({"id": r["id"], "group": "Equipamentos", "title": r["name"], "meta": r["asset_tag"], "subtitle": f"{r['brand']} {r['model']}", "href": f"/equipamentos?busca={r['asset_tag']}"})
        if user.can("departments.manage"):
            for r in conn.execute("select * from departments where unaccent_lower(name || ' ' || code) like %s limit 3", [like]):
                out.append({"id": r["id"], "group": "Departamentos", "title": r["name"], "subtitle": r["location"], "href": f"/departamentos?ver={r['id']}"})
    return out


@app.get("/api/health")
def health():
    with db() as conn:
        conn.execute("select 1")
    return {"ok": True}
