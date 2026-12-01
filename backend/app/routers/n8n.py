import os

from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse

from app.db import db_session, row_to_dict
from app.services.n8n import (
    N8N_GUIDE,
    build_brand_workflow_template,
    build_http_node_config,
    build_post_payload,
    build_workflow_template,
)

router = APIRouter(prefix="/api/n8n", tags=["n8n"])

BASE_URL = os.getenv("MIRZA_BASE_URL", "http://localhost:8000")


@router.get("/guide")
def get_n8n_guide() -> dict:
    return N8N_GUIDE


@router.get("/workflow")
def get_n8n_workflow() -> JSONResponse:
    workflow = build_workflow_template(BASE_URL)
    return JSONResponse(
        content=workflow,
        headers={"Content-Disposition": 'attachment; filename="mirza-n8n-workflow.json"'},
    )


@router.get("/brand-workflow")
def get_brand_n8n_workflow() -> JSONResponse:
    workflow = build_brand_workflow_template(BASE_URL)
    return JSONResponse(
        content=workflow,
        headers={"Content-Disposition": 'attachment; filename="mirza-brand-n8n-workflow.json"'},
    )


@router.get("/config/{shortcode}")
def get_post_n8n_config(shortcode: str) -> dict:
    with db_session() as conn:
        row = conn.execute("SELECT * FROM posts WHERE shortcode = ?", (shortcode,)).fetchone()
        ai_row = conn.execute(
            """
            SELECT * FROM ai_jobs
            WHERE shortcode = ? AND status = 'completed'
            ORDER BY id DESC LIMIT 1
            """,
            (shortcode,),
        ).fetchone()
    post = row_to_dict(row)
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    ai_job = row_to_dict(ai_row)
    payload = build_post_payload(post, BASE_URL, ai_job=ai_job)
    return {
        "node": build_http_node_config(post, BASE_URL),
        "body": payload,
        "webhook_example": {
            "method": "POST",
            "url": f"{BASE_URL}/api/n8n/guide",
            "body": payload,
        },
    }
