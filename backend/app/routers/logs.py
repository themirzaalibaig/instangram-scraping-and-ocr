from fastapi import APIRouter

from app.config import LOG_FILE_PATH

router = APIRouter(prefix="/api/logs", tags=["logs"])


@router.get("")
def get_logs() -> list[str]:
    try:
        if not LOG_FILE_PATH.exists():
            return []
        lines = LOG_FILE_PATH.read_text(encoding="utf-8", errors="replace").splitlines()
        return lines[-100:]
    except Exception as exc:
        return [f"Error reading logs: {exc}"]
