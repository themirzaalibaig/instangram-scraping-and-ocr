from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.db import db_session, row_to_dict
from app.utils.username import parse_username

router = APIRouter(prefix="/api/profiles", tags=["profiles"])


class AddProfileBody(BaseModel):
    username: str


@router.get("")
def get_profiles() -> list[dict]:
    with db_session() as conn:
        rows = conn.execute("SELECT * FROM profiles ORDER BY username ASC").fetchall()
        return [row_to_dict(row) for row in rows if row]


@router.post("")
def add_profile(body: AddProfileBody) -> dict:
    username = parse_username(body.username)
    if not username:
        raise HTTPException(status_code=400, detail="username is required")

    with db_session() as conn:
        existing = conn.execute(
            "SELECT username FROM profiles WHERE username = ?", (username,)
        ).fetchone()
        if existing:
            return {"message": "Profile already exists", "username": username}

        conn.execute(
            "INSERT INTO profiles (username, status) VALUES (?, 'pending')", (username,)
        )

    return {"success": True, "username": username, "message": "Profile added successfully"}


@router.delete("/{username}")
def delete_profile(username: str) -> dict:
    with db_session() as conn:
        conn.execute("DELETE FROM profiles WHERE username = ?", (username,))
        conn.execute("DELETE FROM posts WHERE username = ?", (username,))
    return {"success": True, "message": f"Profile {username} and its posts deleted."}
