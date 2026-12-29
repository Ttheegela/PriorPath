import uuid

from fastapi.testclient import TestClient
from sqlalchemy import Engine, delete, func, select
from sqlalchemy.orm import Session

from app.db.models import AuditEvent, Case, LlmUsage, Workspace
from app.main import app
from app.services import llm_budget


def test_first_request_creates_workspace_and_sets_cookie(db: Engine) -> None:
    c = TestClient(app)
    r = c.get("/api/workspace")
    assert r.status_code == 200
    assert "pp_ws" in c.cookies
    assert c.get("/api/workspace").json()["id"] == r.json()["id"]


def test_tampered_cookie_gets_a_new_workspace(db: Engine) -> None:
    c = TestClient(app)
    first = c.get("/api/workspace").json()["id"]
    c.cookies.clear()
    c.cookies.set("pp_ws", "garbage")
    assert c.get("/api/workspace").json()["id"] != first


def test_cookie_for_deleted_workspace_gets_a_new_one(db: Engine) -> None:
    c = TestClient(app)
    first = c.get("/api/workspace").json()["id"]
    with Session(db) as s:
        s.execute(delete(Workspace).where(Workspace.id == uuid.UUID(first)))
        s.commit()
    assert c.get("/api/workspace").json()["id"] != first


def test_two_clients_get_different_workspaces(db: Engine) -> None:
    assert (
        TestClient(app).get("/api/workspace").json()["id"]
        != TestClient(app).get("/api/workspace").json()["id"]
    )


def test_delete_removes_the_workspace_its_cases_and_the_cookie(db: Engine) -> None:
    c = TestClient(app)
    first = c.get("/api/workspace").json()["id"]
    assert c.delete("/api/workspace").status_code == 204
    assert "pp_ws" not in c.cookies
    with Session(db) as s:
        assert s.get(Workspace, uuid.UUID(first)) is None
        cases = select(func.count()).select_from(Case).where(Case.workspace_id == uuid.UUID(first))
        assert s.scalar(cases) == 0
    assert c.get("/api/workspace").json()["id"] != first


def test_delete_without_a_workspace_creates_nothing(db: Engine) -> None:
    c = TestClient(app)
    assert c.delete("/api/workspace").status_code == 204
    with Session(db) as s:
        assert s.scalar(select(func.count()).select_from(Workspace)) == 0


def test_delete_keeps_ai_usage_counted_but_removes_the_data(db: Engine) -> None:
    c = TestClient(app)
    first = uuid.UUID(c.get("/api/workspace").json()["id"])
    with Session(db) as s:
        assert llm_budget.try_consume(s, first)
        s.commit()
    assert c.delete("/api/workspace").status_code == 204
    assert "pp_ws" not in c.cookies
    with Session(db) as s:
        assert s.scalar(select(func.count()).select_from(Case).where(Case.workspace_id == first)) == 0
        events = select(func.count()).select_from(AuditEvent).where(AuditEvent.workspace_id == first)
        assert s.scalar(events) == 0
        assert s.scalar(select(func.sum(LlmUsage.calls))) == 1
    assert c.get("/api/workspace").json()["id"] != str(first)
