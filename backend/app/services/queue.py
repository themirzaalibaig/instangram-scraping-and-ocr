import asyncio
import logging
from datetime import datetime
from typing import Any, Callable

from app.services.scraper import run_scraper_in_executor

logger = logging.getLogger("mirza_scraper.queue")


class ScrapeQueue:
    def __init__(self) -> None:
        self._lock = asyncio.Lock()
        self._running = False
        self._cancel_requested = False
        self._current_profile: str | None = None
        self._current_post = 0
        self._total_posts = 0
        self._phase = "idle"
        self._job_id: int | None = None
        self._emit: Callable[[str, dict[str, Any]], Any] | None = None

    def set_emit(self, emit: Callable[[str, dict[str, Any]], Any]) -> None:
        self._emit = emit

    @property
    def is_running(self) -> bool:
        return self._running

    @property
    def current_profile(self) -> str | None:
        return self._current_profile

    @property
    def job_id(self) -> int | None:
        return self._job_id

    def is_cancelled(self) -> bool:
        return self._cancel_requested

    def set_job_id(self, job_id: int | None) -> None:
        self._job_id = job_id

    def request_cancel(self) -> bool:
        if not self._running:
            return False
        self._cancel_requested = True
        self._emit_status()
        return True

    def update_progress(
        self,
        *,
        current_post: int | None = None,
        total_posts: int | None = None,
        phase: str | None = None,
        current_profile: str | None = None,
    ) -> None:
        if current_post is not None:
            self._current_post = current_post
        if total_posts is not None:
            self._total_posts = total_posts
        if phase is not None:
            self._phase = phase
        if current_profile is not None:
            self._current_profile = current_profile
        self._emit_status()

    def status(self) -> dict[str, Any]:
        return {
            "scraping_in_progress": self._running,
            "current_profile": self._current_profile,
            "current_post": self._current_post,
            "total_posts": self._total_posts,
            "phase": self._phase,
            "job_id": self._job_id,
            "cancel_requested": self._cancel_requested,
        }

    def _emit_status(self) -> None:
        if self._emit:
            self._emit("status", self.status())

    async def enqueue(self, username: str | None = None) -> bool:
        if self._lock.locked():
            return False

        async with self._lock:
            self._running = True
            self._cancel_requested = False
            self._current_profile = username
            self._current_post = 0
            self._total_posts = 0
            self._phase = "starting"
            self._job_id = None
            emit = self._emit or (lambda _e, _d: None)
            self._emit_status()
            try:
                await run_scraper_in_executor(username, emit, self)
            except Exception as exc:
                logger.exception("Scrape queue error: %s", exc)
                emit("log", {"message": str(exc), "level": "error", "ts": datetime.now().isoformat()})
            finally:
                self._running = False
                self._cancel_requested = False
                self._current_profile = None
                self._current_post = 0
                self._total_posts = 0
                self._phase = "idle"
                self._job_id = None
                self._emit_status()
        return True


scrape_queue = ScrapeQueue()
