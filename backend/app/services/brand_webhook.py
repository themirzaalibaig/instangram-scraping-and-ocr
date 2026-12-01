import logging

import httpx

from app.services.settings_store import get_setting

logger = logging.getLogger("mirza_scraper.brand_webhook")


def notify_brand_post_ready(payload: dict, *, url: str | None = None) -> bool:
    target = url or get_setting("brand_webhook_url", "")
    if not target or not isinstance(target, str):
        logger.info("brand_webhook_url not configured; skipping dispatch")
        return False
    try:
        with httpx.Client(timeout=20.0) as client:
            res = client.post(target, json=payload)
            res.raise_for_status()
        logger.info("Brand webhook delivered for post_id=%s", payload.get("post_id"))
        return True
    except Exception as exc:
        logger.warning("Brand webhook failed: %s", exc)
        return False
