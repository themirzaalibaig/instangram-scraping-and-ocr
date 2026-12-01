from fastapi import APIRouter

from app.config import DEFAULT_PROFILES
from app.db import db_session

router = APIRouter(prefix="/api/seed", tags=["seed"])


@router.post("")
def seed_profiles() -> dict:
    added = 0
    with db_session() as conn:
        for username in DEFAULT_PROFILES:
            existing = conn.execute(
                "SELECT username FROM profiles WHERE username = ?", (username,)
            ).fetchone()
            if not existing:
                conn.execute(
                    "INSERT INTO profiles (username, status) VALUES (?, 'pending')", (username,)
                )
                added += 1
    return {"success": True, "added": added, "total": len(DEFAULT_PROFILES)}
