import os

from fastapi import APIRouter, Request, Response

from app.api.deps import COOKIE_NAME, SessionDep, WorkspaceDep, _load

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
        session.delete(ws)
        session.commit()
    response = Response(status_code=204)
    response.delete_cookie(COOKIE_NAME, httponly=True, samesite="lax", secure=os.environ.get("VERCEL") == "1")
    return response
