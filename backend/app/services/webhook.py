import logging

import httpx

from app.services.settings_store import get_setting

logger = logging.getLogger("mirza_scraper.webhook")


def notify_scrape_complete(payload: dict) -> None:
    url = get_setting("scrape_webhook_url", "")
    if not url or not isinstance(url, str):
        return
    try:
        with httpx.Client(timeout=10.0) as client:
            res = client.post(url, json=payload)
            res.raise_for_status()
        logger.info("Scrape webhook delivered to %s", url)
    except Exception as exc:
        logger.warning("Scrape webhook failed: %s", exc)
