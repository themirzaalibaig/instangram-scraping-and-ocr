from app.services.brand_kit import build_flow_prompt, load_brand_kit
from app.services.brand_posts import claim_post, get_stats, mark_uploaded, seed_posts_if_empty
from app.db import init_db


def test_build_flow_prompt_contains_quote():
    kit = load_brand_kit()
    post = {
        "quote": "We don't fear writing code.",
        "highlightWords": ["writing code"],
    }
    prompt = build_flow_prompt(kit, post)
    assert "We don't fear writing code." in prompt
    assert "writing code" in prompt
    assert "Typography-only" in prompt or "Typography-only poster" in prompt


def test_seed_and_stats():
    init_db()
    seed_posts_if_empty()
    stats = get_stats()
    assert stats["total"] >= 20
    assert stats["pending"] >= 1


def test_claim_and_upload_flow():
    from app.services.brand_posts import STATUS_IMAGE_READY, update_post

    init_db()
    update_post(
        20,
        status=STATUS_IMAGE_READY,
        image_path="/brand_outputs/test.png",
        platform=None,
        platform_post_id=None,
        uploaded_at=None,
        dispatched_at=None,
        n8n_execution_id=None,
        error=None,
    )
    post_id = 20

    claimed = claim_post(post_id, n8n_execution_id="exec-1")
    assert claimed is not None
    assert claimed["status"] == "dispatched"

    uploaded = mark_uploaded(
        post_id,
        platform="instagram",
        platform_post_id="ig-123",
        n8n_execution_id="exec-1",
    )
    assert uploaded is not None
    assert uploaded["status"] == "uploaded"
    assert uploaded["platform_post_id"] == "ig-123"

    duplicate_claim = claim_post(post_id)
    assert duplicate_claim is None
