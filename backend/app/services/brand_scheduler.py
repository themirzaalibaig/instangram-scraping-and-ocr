import asyncio
import logging
from datetime import datetime, timezone

from app.services.brand_pipeline import run_daily_pipeline
from app.services.settings_store import get_setting

logger = logging.getLogger("mirza_scraper.brand_scheduler")

_last_run_date: str | None = None


async def brand_daily_scheduler() -> None:
    global _last_run_date
    while True:
        await asyncio.sleep(60)
        if not bool(get_setting("brand_daily_enabled", False)):
            continue
        now = datetime.now(timezone.utc)
        target_hour = int(get_setting("brand_daily_hour_utc", 9) or 9)
        today = now.date().isoformat()
        if now.hour != target_hour or _last_run_date == today:
            continue
        try:
            logger.info("Running scheduled brand daily pipeline")
            result = await asyncio.to_thread(run_daily_pipeline)
            _last_run_date = today
            logger.info("Brand daily pipeline finished: %s", result)
        except Exception as exc:
            logger.exception("Brand daily pipeline failed: %s", exc)
