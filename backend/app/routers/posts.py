import csv
import io
import json
import os

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import JSONResponse, StreamingResponse

from app.db import db_session, row_to_dict

router = APIRouter(prefix="/api/posts", tags=["posts"])

MIRZA_BASE_URL = os.getenv("MIRZA_BASE_URL", "http://localhost:8000")


def _screenshot_url(path: str | None) -> str:
    if not path:
        return ""
    return f"{MIRZA_BASE_URL}/screenshots/{path}"


def _export_row(post: dict) -> dict:
    return {
        "username": post.get("username", ""),
        "shortcode": post.get("shortcode", ""),
        "type": post.get("type", ""),
        "url": post.get("url", ""),
        "caption": post.get("caption") or "",
        "ocr_text": post.get("ocr_text") or "",
        "screenshot_url": _screenshot_url(post.get("screenshot_path")),
        "image_url": post.get("image_url") or "",
        "screenshot_status": post.get("screenshot_status", ""),
        "scraped_at": post.get("scraped_at") or "",
    }


@router.get("")
def get_posts(
    username: str = Query(default=""),
    shortcode: str = Query(default=""),
    type: str = Query(default=""),
    q: str = Query(default=""),
    status: str = Query(default=""),
    limit: int = Query(default=50, ge=1, le=500),
) -> list[dict]:
    sql = "SELECT * FROM posts WHERE 1=1"
    params: list = []

    if username:
        sql += " AND username = ?"
        params.append(username)
    if shortcode:
        sql += " AND shortcode = ?"
        params.append(shortcode)
    if type:
        sql += " AND type = ?"
        params.append(type)
    if status:
        sql += " AND screenshot_status = ?"
        params.append(status)
    if q:
        sql += " AND (caption LIKE ? OR ocr_text LIKE ?)"
        params.extend([f"%{q}%", f"%{q}%"])

    sql += " ORDER BY scraped_at DESC LIMIT ?"
    params.append(limit)

    with db_session() as conn:
        rows = conn.execute(sql, params).fetchall()
        return [row_to_dict(row) for row in rows if row]


@router.post("/retry-blanks")
def retry_blank_reels(username: str = Query(...)) -> dict:
    with db_session() as conn:
        cur = conn.execute(
            """
            UPDATE posts SET screenshot_status = 'pending', screenshot_path = NULL, ocr_text = NULL
            WHERE username = ?
              AND type = 'reel'
              AND (
                screenshot_status = 'failed'
                OR (screenshot_status = 'completed' AND (ocr_text IS NULL OR ocr_text = ''))
              )
            """,
            (username,),
        )
        return {"success": True, "reset_count": cur.rowcount}


@router.get("/export", response_model=None)
def export_posts(
    username: str = Query(...),
    format: str = Query(default="json", pattern="^(json|csv)$"),
) -> JSONResponse | StreamingResponse:
    with db_session() as conn:
        rows = conn.execute(
            "SELECT * FROM posts WHERE username = ? ORDER BY scraped_at DESC",
            (username,),
        ).fetchall()
        posts = [row_to_dict(row) for row in rows if row]

    if not posts:
        raise HTTPException(status_code=404, detail="No posts found for this profile")

    rows_out = [_export_row(p) for p in posts]

    if format == "json":
        return JSONResponse(
            content=rows_out,
            headers={
                "Content-Disposition": f'attachment; filename="{username}-posts.json"'
            },
        )

    buffer = io.StringIO()
    writer = csv.DictWriter(buffer, fieldnames=list(rows_out[0].keys()))
    writer.writeheader()
    writer.writerows(rows_out)
    buffer.seek(0)
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{username}-posts.csv"'},
    )
