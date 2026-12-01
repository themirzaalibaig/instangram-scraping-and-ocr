from fastapi import APIRouter, Query

from app.db import db_session, row_to_dict

router = APIRouter(prefix="/api/jobs", tags=["jobs"])


@router.get("")
def list_jobs(limit: int = Query(default=50, ge=1, le=200)) -> list[dict]:
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT * FROM scrape_jobs
            ORDER BY started_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
        return [row_to_dict(row) for row in rows if row]
