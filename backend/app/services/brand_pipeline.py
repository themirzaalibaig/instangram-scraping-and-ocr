import logging

from app.config import BRAND_OUTPUTS_DIR
from app.services.brand_kit import build_n8n_payload
from app.services.brand_posts import (
    STATUS_FAILED,
    STATUS_GENERATING,
    STATUS_IMAGE_READY,
    STATUS_PENDING,
    claim_post,
    get_post,
    set_status,
    update_post,
)
from app.services.brand_refill import ensure_queue
from app.services.brand_webhook import notify_brand_post_ready
from app.services.flow_generator import FlowGenerationError, generate_flow_image
from app.services.settings_store import get_setting
from app.webbridge.client import WebBridgeError

logger = logging.getLogger("mirza_scraper.brand_pipeline")


def _public_base_url() -> str:
    return str(get_setting("brand_public_base_url", "http://127.0.0.1:8000") or "http://127.0.0.1:8000")


def generate_image_for_post(post_id: int) -> dict:
    post = get_post(post_id)
    if not post:
        raise ValueError(f"Brand post {post_id} not found")
    if post["status"] == STATUS_IMAGE_READY and post.get("image_path"):
        return post
    if post["status"] not in {STATUS_PENDING, STATUS_FAILED, STATUS_GENERATING}:
        raise ValueError(f"Post {post_id} is in status {post['status']} and cannot be generated")

    set_status(post_id, STATUS_GENERATING, error=None)
    prompt = post.get("flow_prompt") or ""
    if not prompt:
        from app.services.brand_kit import build_flow_prompt, load_brand_kit

        prompt = build_flow_prompt(load_brand_kit(), post)
        update_post(post_id, flow_prompt=prompt)

    output_path = BRAND_OUTPUTS_DIR / f"brand_{post_id}.png"
    try:
        saved = generate_flow_image(prompt, output_path)
        public_path = f"/brand_outputs/{saved.name}"
        updated = set_status(
            post_id,
            STATUS_IMAGE_READY,
            image_path=public_path,
            error=None,
        )
        logger.info("Generated brand image for post %s at %s", post_id, public_path)
        return updated or get_post(post_id) or {}
    except (FlowGenerationError, WebBridgeError) as exc:
        set_status(post_id, STATUS_FAILED, error=str(exc))
        raise


def dispatch_post_to_n8n(post_id: int, *, auto_claim: bool = True) -> dict:
    post = get_post(post_id)
    if not post:
        raise ValueError(f"Brand post {post_id} not found")
    if post["status"] != STATUS_IMAGE_READY:
        raise ValueError(f"Post {post_id} must be image_ready before dispatch")

    payload = build_n8n_payload(post, base_url=_public_base_url())
    delivered = notify_brand_post_ready(payload)
    if not delivered:
        raise ValueError("brand_webhook_url is not configured or delivery failed")

    if auto_claim:
        claimed = claim_post(post_id, n8n_execution_id=None)
        if claimed:
            post = claimed
    return {"post": post, "payload": payload, "delivered": delivered}


def run_daily_pipeline(*, generate: bool = True, dispatch: bool = True) -> dict:
    refill = ensure_queue()
    result: dict = {
        "refill": refill,
        "generated_image": None,
        "dispatched": None,
        "errors": [],
    }

    from app.services.brand_posts import get_next_pending

    pending = get_next_pending()
    if not pending:
        result["errors"].append("No pending posts available after refill")
        return result

    post_id = int(pending["id"])
    if generate:
        try:
            image_post = generate_image_for_post(post_id)
            result["generated_image"] = {"post_id": post_id, "image_path": image_post.get("image_path")}
        except Exception as exc:
            result["errors"].append(f"Image generation failed for {post_id}: {exc}")
            return result

    auto_dispatch = bool(get_setting("brand_auto_dispatch_n8n", True))
    if dispatch and auto_dispatch:
        try:
            result["dispatched"] = dispatch_post_to_n8n(post_id)
        except Exception as exc:
            result["errors"].append(f"n8n dispatch failed for {post_id}: {exc}")

    result["stats"] = refill.get("stats")
    return result
