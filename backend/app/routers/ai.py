import base64
import json
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from app.config import AI_OUTPUTS_DIR
from app.db import db_session, row_to_dict
from app.services.ai_compositor import overlay_logo

router = APIRouter(prefix="/api/ai", tags=["ai"])


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


class AiJobCreate(BaseModel):
    shortcode: str
    job_type: str = "prompt"
    status: str = "running"
    provider: str | None = None
    model: str | None = None


class AiJobUpdate(BaseModel):
    status: str | None = None
    prompt_used: str | None = None
    prompt_source: str | None = None
    provider: str | None = None
    model: str | None = None
    output_paths: list[str] | None = None
    diagnostics_json: dict | list | str | None = None
    error: str | None = None


class AiOutputSave(BaseModel):
    job_id: int
    shortcode: str
    images: list[str] = Field(default_factory=list)
    overlay_logo: bool = False
    overlay_position: str = "bottom-right"


@router.post("/jobs")
def create_ai_job(body: AiJobCreate) -> dict:
    with db_session() as conn:
        cur = conn.execute(
            """
            INSERT INTO ai_jobs (shortcode, job_type, status, provider, model, created_at, started_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                body.shortcode,
                body.job_type,
                body.status,
                body.provider,
                body.model,
                _utc_now(),
                _utc_now() if body.status == "running" else None,
            ),
        )
        job_id = cur.lastrowid
        row = conn.execute("SELECT * FROM ai_jobs WHERE id = ?", (job_id,)).fetchone()
    job = row_to_dict(row)
    return {"job": job}


@router.patch("/jobs/{job_id}")
def update_ai_job(job_id: int, body: AiJobUpdate) -> dict:
    fields: list[str] = []
    values: list[object] = []
    data = body.model_dump(exclude_none=True)
    if "output_paths" in data:
        data["output_paths"] = json.dumps(data["output_paths"])
    if "diagnostics_json" in data and not isinstance(data["diagnostics_json"], str):
        data["diagnostics_json"] = json.dumps(data["diagnostics_json"])
    for key, value in data.items():
        fields.append(f"{key} = ?")
        values.append(value)
    if not fields:
        raise HTTPException(status_code=400, detail="No fields to update")
    if body.status in {"completed", "failed"}:
        fields.append("finished_at = ?")
        values.append(_utc_now())
    values.append(job_id)
    with db_session() as conn:
        conn.execute(f"UPDATE ai_jobs SET {', '.join(fields)} WHERE id = ?", values)
        row = conn.execute("SELECT * FROM ai_jobs WHERE id = ?", (job_id,)).fetchone()
    job = row_to_dict(row)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return {"job": job}


@router.post("/outputs")
def save_ai_outputs(body: AiOutputSave) -> dict:
    if not body.images:
        raise HTTPException(status_code=400, detail="No images provided")
    AI_OUTPUTS_DIR.mkdir(parents=True, exist_ok=True)
    saved: list[str] = []
    for index, b64 in enumerate(body.images):
        try:
            raw = base64.b64decode(b64.split(",", 1)[-1])
        except (ValueError, TypeError) as exc:
            raise HTTPException(status_code=400, detail=f"Invalid image {index}") from exc
        filename = f"{body.shortcode}_{body.job_id}_{index}.png"
        path = AI_OUTPUTS_DIR / filename
        path.write_bytes(raw)
        if body.overlay_logo:
            overlay_logo(path, position=body.overlay_position)
        saved.append(f"/ai_outputs/{filename}")

    with db_session() as conn:
        conn.execute(
            """
            UPDATE ai_jobs
            SET status = 'completed', output_paths = ?, finished_at = ?
            WHERE id = ?
            """,
            (json.dumps(saved), _utc_now(), body.job_id),
        )
        row = conn.execute("SELECT * FROM ai_jobs WHERE id = ?", (body.job_id,)).fetchone()
    return {"output_paths": saved, "job": row_to_dict(row)}


@router.get("/jobs")
def list_ai_jobs(
    shortcode: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
) -> list[dict]:
    with db_session() as conn:
        if shortcode:
            rows = conn.execute(
                """
                SELECT * FROM ai_jobs
                WHERE shortcode = ?
                ORDER BY id DESC
                LIMIT ?
                """,
                (shortcode, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM ai_jobs ORDER BY id DESC LIMIT ?",
                (limit,),
            ).fetchall()
    return [row_to_dict(row) for row in rows if row]


@router.get("/coverage")
def ai_coverage(username: str = Query(..., min_length=1)) -> dict:
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT aj.shortcode, aj.status, aj.output_paths, aj.id
            FROM ai_jobs aj
            INNER JOIN posts p ON p.shortcode = aj.shortcode
            WHERE p.username = ?
              AND aj.status = 'completed'
              AND aj.output_paths IS NOT NULL
            ORDER BY aj.id DESC
            """,
            (username,),
        ).fetchall()

    coverage: dict[str, dict] = {}
    for row in rows:
        job = row_to_dict(row)
        if not job:
            continue
        shortcode = str(job.get("shortcode") or "")
        if not shortcode or shortcode in coverage:
            continue
        output_count = 0
        raw_paths = job.get("output_paths")
        if raw_paths:
            try:
                parsed = json.loads(raw_paths)
                if isinstance(parsed, list):
                    output_count = len(parsed)
            except json.JSONDecodeError:
                pass
        coverage[shortcode] = {
            "job_id": job.get("id"),
            "output_count": output_count,
        }

    return {"username": username, "shortcodes": coverage}
