import os

from fastapi import APIRouter, Request, Response
from sqlalchemy import delete, select

from app.api.deps import COOKIE_NAME, SessionDep, WorkspaceDep, _load
from app.db.models import AuditEvent, Case, LlmUsage

router = APIRouter()


@router.get("/api/workspace")
def get_workspace(ws: WorkspaceDep) -> dict[str, str]:
    return {"id": str(ws.id), "created_at": ws.created_at.isoformat()}


@router.delete("/api/workspace", status_code=204)
def delete_workspace(request: Request, session: SessionDep) -> Response:
    """Delete this browser's workspace and everything in it. Never creates one."""
    raw = request.cookies.get(COOKIE_NAME)
    ws = _load(session, raw) if raw else None
    if ws is not None:
        used_ai = session.scalar(select(LlmUsage.workspace_id).where(LlmUsage.workspace_id == ws.id).limit(1))
        if used_ai is None:
            session.delete(ws)
        else:
            # Keep the empty row and its AI-usage counters until the daily clean-up, so deleting
            # and starting again can't reset the hourly AI budget. All the data still goes.
            session.execute(delete(Case).where(Case.workspace_id == ws.id))
            session.execute(delete(AuditEvent).where(AuditEvent.workspace_id == ws.id))
        session.commit()
    response = Response(status_code=204)
    response.delete_cookie(COOKIE_NAME, httponly=True, samesite="lax", secure=os.environ.get("VERCEL") == "1")
    return response
