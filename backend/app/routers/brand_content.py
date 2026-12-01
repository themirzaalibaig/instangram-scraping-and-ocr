from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from app.services.brand_kit import build_n8n_payload, load_brand_kit, save_brand_kit
from app.services.brand_pipeline import (
    dispatch_post_to_n8n,
    generate_image_for_post,
    run_daily_pipeline,
)
from app.services.brand_posts import (
    claim_post,
    get_post,
    get_stats,
    import_posts,
    list_posts,
    mark_uploaded,
    rebuild_flow_prompts,
)
from app.services.brand_refill import ensure_queue, generate_posts
from app.services.settings_store import get_setting

router = APIRouter(prefix="/api/brand", tags=["brand"])


class BrandPostsImport(BaseModel):
    posts: list[dict]
    replace: bool = False


class BrandClaimBody(BaseModel):
    n8n_execution_id: str | None = None


class BrandUploadedBody(BaseModel):
    platform: str | None = None
    platform_post_id: str | None = None
    n8n_execution_id: str | None = None


class BrandRefillBody(BaseModel):
    count: int = Field(default=5, ge=1, le=20)


class BrandDailyRunBody(BaseModel):
    generate: bool = True
    dispatch: bool = True


def _public_base_url() -> str:
    return str(get_setting("brand_public_base_url", "http://127.0.0.1:8000") or "http://127.0.0.1:8000")


@router.get("/kit")
def get_brand_kit() -> dict:
    return load_brand_kit()


@router.put("/kit")
def put_brand_kit(body: dict) -> dict:
    saved = save_brand_kit(body)
    rebuild_flow_prompts()
    return saved


@router.get("/stats")
def brand_stats() -> dict:
    return get_stats()


@router.get("/posts")
def brand_posts(
    status: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
) -> list[dict]:
    return list_posts(status=status, limit=limit, offset=offset)


@router.get("/posts/ready")
def brand_posts_ready(limit: int = Query(default=1, ge=1, le=20)) -> list[dict]:
    from app.services.brand_posts import get_next_ready

    posts = get_next_ready(limit=limit)
    base = _public_base_url()
    return [
        {
            **post,
            "post_id": post["id"],
            "n8n_payload": build_n8n_payload(post, base_url=base),
        }
        for post in posts
    ]


@router.get("/posts/{post_id}")
def brand_post_detail(post_id: int) -> dict:
    post = get_post(post_id)
    if not post:
        raise HTTPException(status_code=404, detail="Brand post not found")
    return {
        **post,
        "n8n_payload": build_n8n_payload(post, base_url=_public_base_url()),
    }


@router.post("/posts/import")
def brand_posts_import(body: BrandPostsImport) -> dict:
    count = import_posts(body.posts, replace=body.replace)
    return {"imported": count, "stats": get_stats()}


@router.post("/posts/{post_id}/generate")
def brand_post_generate(post_id: int) -> dict:
    try:
        post = generate_image_for_post(post_id)
        return {"success": True, "post": post}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/posts/{post_id}/claim")
def brand_post_claim(post_id: int, body: BrandClaimBody | None = None) -> dict:
    claimed = claim_post(post_id, n8n_execution_id=body.n8n_execution_id if body else None)
    if not claimed:
        raise HTTPException(
            status_code=409,
            detail="Post is not claimable (must be image_ready and not already dispatched/uploaded)",
        )
    return {"success": True, "post": claimed}


@router.post("/posts/{post_id}/uploaded")
def brand_post_uploaded(post_id: int, body: BrandUploadedBody) -> dict:
    updated = mark_uploaded(
        post_id,
        platform=body.platform,
        platform_post_id=body.platform_post_id,
        n8n_execution_id=body.n8n_execution_id,
    )
    if not updated:
        raise HTTPException(status_code=409, detail="Post cannot be marked uploaded")
    return {"success": True, "post": updated}


@router.post("/posts/{post_id}/dispatch")
def brand_post_dispatch(post_id: int) -> dict:
    try:
        return dispatch_post_to_n8n(post_id)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/refill")
def brand_refill(body: BrandRefillBody) -> dict:
    created = generate_posts(body.count)
    return {"generated": len(created), "posts": created, "stats": get_stats()}


@router.post("/ensure-queue")
def brand_ensure_queue() -> dict:
    return ensure_queue()


@router.post("/daily-run")
def brand_daily_run(body: BrandDailyRunBody | None = None) -> dict:
    opts = body or BrandDailyRunBody()
    return run_daily_pipeline(generate=opts.generate, dispatch=opts.dispatch)


@router.post("/rebuild-prompts")
def brand_rebuild_prompts() -> dict:
    updated = rebuild_flow_prompts()
    return {"updated": updated}
