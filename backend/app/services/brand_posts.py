import json
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from app.config import BRAND_POSTS_SEED_PATH
from app.db import db_session, row_to_dict
from app.services.brand_kit import build_flow_prompt, load_brand_kit

logger = logging.getLogger("mirza_scraper.brand_posts")

STATUS_PENDING = "pending"
STATUS_GENERATING = "generating_image"
STATUS_IMAGE_READY = "image_ready"
STATUS_DISPATCHED = "dispatched"
STATUS_UPLOADED = "uploaded"
STATUS_FAILED = "failed"

TERMINAL_STATUSES = frozenset({STATUS_UPLOADED})
ACTIVE_QUEUE_STATUSES = frozenset({STATUS_PENDING, STATUS_GENERATING, STATUS_IMAGE_READY, STATUS_DISPATCHED})


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _parse_json_field(raw: Any, fallback: Any) -> Any:
    if raw is None:
        return fallback
    if isinstance(raw, (dict, list)):
        return raw
    if isinstance(raw, str):
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            return fallback
    return fallback


def serialize_post(row: dict[str, Any] | None) -> dict[str, Any] | None:
    if not row:
        return None
    post = dict(row)
    post["highlight_words"] = _parse_json_field(post.get("highlight_words"), [])
    post["caption"] = _parse_json_field(post.get("caption"), {"type": "story", "text": ""})
    post["hashtags"] = _parse_json_field(post.get("hashtags"), [])
    return post


def seed_posts_if_empty() -> int:
    with db_session() as conn:
        count = conn.execute("SELECT COUNT(*) FROM brand_posts").fetchone()[0]
        if count > 0:
            return 0
        if not BRAND_POSTS_SEED_PATH.exists():
            logger.warning("Brand posts seed file missing: %s", BRAND_POSTS_SEED_PATH)
            return 0
        with BRAND_POSTS_SEED_PATH.open(encoding="utf-8") as f:
            seed = json.load(f)
        if not isinstance(seed, list):
            return 0
        kit = load_brand_kit()
        inserted = 0
        for item in seed:
            if not isinstance(item, dict):
                continue
            post_id = int(item.get("id", 0))
            flow_prompt = build_flow_prompt(kit, item)
            conn.execute(
                """
                INSERT INTO brand_posts (
                    id, category, quote, highlight_words, caption, hashtags,
                    flow_prompt, status, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    post_id,
                    item.get("category"),
                    item.get("quote"),
                    json.dumps(item.get("highlightWords") or []),
                    json.dumps(item.get("caption") or {}),
                    json.dumps(item.get("hashtags") or []),
                    flow_prompt,
                    STATUS_PENDING,
                    _utc_now(),
                ),
            )
            inserted += 1
        logger.info("Seeded %s brand posts", inserted)
        return inserted


def list_posts(
    *,
    status: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[dict[str, Any]]:
    with db_session() as conn:
        if status:
            rows = conn.execute(
                """
                SELECT * FROM brand_posts
                WHERE status = ?
                ORDER BY id ASC
                LIMIT ? OFFSET ?
                """,
                (status, limit, offset),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT * FROM brand_posts
                ORDER BY id ASC
                LIMIT ? OFFSET ?
                """,
                (limit, offset),
            ).fetchall()
    return [serialize_post(row_to_dict(row)) for row in rows if row]


def get_post(post_id: int) -> dict[str, Any] | None:
    with db_session() as conn:
        row = conn.execute("SELECT * FROM brand_posts WHERE id = ?", (post_id,)).fetchone()
    return serialize_post(row_to_dict(row))


def get_stats() -> dict[str, Any]:
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT status, COUNT(*) AS count
            FROM brand_posts
            GROUP BY status
            """
        ).fetchall()
        total = conn.execute("SELECT COUNT(*) FROM brand_posts").fetchone()[0]
        next_id = conn.execute("SELECT COALESCE(MAX(id), 0) + 1 FROM brand_posts").fetchone()[0]
    by_status = {str(row[0]): int(row[1]) for row in rows}
    return {
        "total": int(total),
        "next_id": int(next_id),
        "by_status": by_status,
        "pending": by_status.get(STATUS_PENDING, 0),
        "image_ready": by_status.get(STATUS_IMAGE_READY, 0),
        "uploaded": by_status.get(STATUS_UPLOADED, 0),
    }


def count_by_status(status: str) -> int:
    with db_session() as conn:
        row = conn.execute(
            "SELECT COUNT(*) FROM brand_posts WHERE status = ?",
            (status,),
        ).fetchone()
    return int(row[0]) if row else 0


def get_next_pending() -> dict[str, Any] | None:
    with db_session() as conn:
        row = conn.execute(
            """
            SELECT * FROM brand_posts
            WHERE status = ?
            ORDER BY id ASC
            LIMIT 1
            """,
            (STATUS_PENDING,),
        ).fetchone()
    return serialize_post(row_to_dict(row))


def get_next_ready(limit: int = 1) -> list[dict[str, Any]]:
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT * FROM brand_posts
            WHERE status = ?
            ORDER BY id ASC
            LIMIT ?
            """,
            (STATUS_IMAGE_READY, limit),
        ).fetchall()
    return [serialize_post(row_to_dict(row)) for row in rows if row]


def update_post(post_id: int, **fields: Any) -> dict[str, Any] | None:
    if not fields:
        return get_post(post_id)
    json_fields = {"highlight_words", "caption", "hashtags"}
    values: list[Any] = []
    sets: list[str] = []
    for key, value in fields.items():
        if key in json_fields and not isinstance(value, str):
            value = json.dumps(value)
        sets.append(f"{key} = ?")
        values.append(value)
    values.append(post_id)
    with db_session() as conn:
        conn.execute(
            f"UPDATE brand_posts SET {', '.join(sets)} WHERE id = ?",
            values,
        )
        row = conn.execute("SELECT * FROM brand_posts WHERE id = ?", (post_id,)).fetchone()
    return serialize_post(row_to_dict(row))


def set_status(post_id: int, status: str, **extra: Any) -> dict[str, Any] | None:
    return update_post(post_id, status=status, **extra)


def claim_post(post_id: int, n8n_execution_id: str | None = None) -> dict[str, Any] | None:
    with db_session() as conn:
        cur = conn.execute(
            """
            UPDATE brand_posts
            SET status = ?, n8n_execution_id = ?, dispatched_at = ?
            WHERE id = ? AND status = ?
            """,
            (
                STATUS_DISPATCHED,
                n8n_execution_id,
                _utc_now(),
                post_id,
                STATUS_IMAGE_READY,
            ),
        )
        if cur.rowcount == 0:
            return None
        row = conn.execute("SELECT * FROM brand_posts WHERE id = ?", (post_id,)).fetchone()
    return serialize_post(row_to_dict(row))


def mark_uploaded(
    post_id: int,
    *,
    platform: str | None = None,
    platform_post_id: str | None = None,
    n8n_execution_id: str | None = None,
) -> dict[str, Any] | None:
    with db_session() as conn:
        cur = conn.execute(
            """
            UPDATE brand_posts
            SET status = ?, platform = ?, platform_post_id = ?,
                n8n_execution_id = COALESCE(?, n8n_execution_id),
                uploaded_at = ?
            WHERE id = ? AND status IN (?, ?)
            """,
            (
                STATUS_UPLOADED,
                platform,
                platform_post_id,
                n8n_execution_id,
                _utc_now(),
                post_id,
                STATUS_DISPATCHED,
                STATUS_IMAGE_READY,
            ),
        )
        if cur.rowcount == 0:
            row = conn.execute(
                "SELECT * FROM brand_posts WHERE id = ? AND status = ?",
                (post_id, STATUS_UPLOADED),
            ).fetchone()
            if row:
                return serialize_post(row_to_dict(row))
            return None
        row = conn.execute("SELECT * FROM brand_posts WHERE id = ?", (post_id,)).fetchone()
    return serialize_post(row_to_dict(row))


def import_posts(items: list[dict[str, Any]], *, replace: bool = False) -> int:
    kit = load_brand_kit()
    with db_session() as conn:
        if replace:
            conn.execute("DELETE FROM brand_posts")
        next_id = conn.execute("SELECT COALESCE(MAX(id), 0) FROM brand_posts").fetchone()[0]
        inserted = 0
        for item in items:
            if not isinstance(item, dict):
                continue
            post_id = item.get("id")
            if post_id is None:
                next_id += 1
                post_id = next_id
            flow_prompt = build_flow_prompt(kit, item)
            conn.execute(
                """
                INSERT OR REPLACE INTO brand_posts (
                    id, category, quote, highlight_words, caption, hashtags,
                    flow_prompt, status, created_at
                ) VALUES (
                    ?, ?, ?, ?, ?, ?, ?,
                    COALESCE((SELECT status FROM brand_posts WHERE id = ?), ?),
                    COALESCE((SELECT created_at FROM brand_posts WHERE id = ?), ?)
                )
                """,
                (
                    int(post_id),
                    item.get("category"),
                    item.get("quote"),
                    json.dumps(item.get("highlightWords") or item.get("highlight_words") or []),
                    json.dumps(item.get("caption") or {}),
                    json.dumps(item.get("hashtags") or []),
                    flow_prompt,
                    int(post_id),
                    STATUS_PENDING,
                    int(post_id),
                    _utc_now(),
                ),
            )
            inserted += 1
    return inserted


def rebuild_flow_prompts() -> int:
    kit = load_brand_kit()
    posts = list_posts(limit=10_000)
    updated = 0
    for post in posts:
        if not post:
            continue
        prompt = build_flow_prompt(kit, post)
        update_post(int(post["id"]), flow_prompt=prompt)
        updated += 1
    return updated
