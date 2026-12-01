import asyncio
import logging
import time
from datetime import datetime
from typing import TYPE_CHECKING, Any, Callable

from app.config import (
    PAGE_LOAD_WAIT,
    POST_LOAD_WAIT,
    SCRAPE_POST_LIMIT,
    SCREENSHOTS_DIR,
)
from app.db import db_session, row_to_dict
from app.services.instagram_js import POSTS_JS, PROFILE_JS, SCROLL_PROFILE_JS
from app.services.ocr import run_ocr
from app.services.profile_scroll import should_stop_scrolling
from app.services.screenshot import capture_post_screenshot
from app.services.settings_store import get_setting
from app.services.webhook import notify_scrape_complete
from app.webbridge.client import WebBridgeClient, WebBridgeError

if TYPE_CHECKING:
    from app.services.queue import ScrapeQueue

logger = logging.getLogger("mirza_scraper.scraper")

EventCallback = Callable[[str, dict[str, Any]], Any]


def _scroll_settings() -> tuple[int, int, float]:
    return (
        int(get_setting("scrape_scroll_count", 25)),
        int(get_setting("scrape_scroll_idle_max", 4)),
        float(get_setting("scrape_scroll_wait", 2.5)),
    )


class ScraperService:
    def __init__(self, emit: EventCallback | None = None, queue: "ScrapeQueue | None" = None) -> None:
        self.emit = emit or (lambda _event, _data: None)
        self.queue = queue
        self.client = WebBridgeClient()
        self._failures = 0
        self._processed = 0
        self._found = 0
        self._job_id: int | None = None

    def _log(self, message: str, level: str = "info") -> None:
        getattr(logger, level)(message)
        self.emit("log", {"message": message, "level": level, "ts": datetime.now().isoformat()})

    def _cancelled(self) -> bool:
        return bool(self.queue and self.queue.is_cancelled())

    def _set_progress(
        self,
        *,
        current_post: int | None = None,
        total_posts: int | None = None,
        phase: str | None = None,
        current_profile: str | None = None,
    ) -> None:
        if self.queue:
            self.queue.update_progress(
                current_post=current_post,
                total_posts=total_posts,
                phase=phase,
                current_profile=current_profile,
            )

    def _start_job(self, username: str | None) -> None:
        started = datetime.now().isoformat()
        with db_session() as conn:
            cur = conn.execute(
                """
                INSERT INTO scrape_jobs (username, started_at, status)
                VALUES (?, ?, 'running')
                """,
                (username, started),
            )
            self._job_id = cur.lastrowid
        if self.queue and self._job_id:
            self.queue.set_job_id(self._job_id)

    def _finish_job(self, status: str, cancelled: bool = False) -> None:
        if not self._job_id:
            return
        with db_session() as conn:
            conn.execute(
                """
                UPDATE scrape_jobs SET
                    finished_at = ?, posts_found = ?, posts_processed = ?,
                    failures = ?, status = ?, cancelled = ?
                WHERE id = ?
                """,
                (
                    datetime.now().isoformat(),
                    self._found,
                    self._processed,
                    self._failures,
                    status,
                    1 if cancelled else 0,
                    self._job_id,
                ),
            )

    def _emit_profile(self, username: str) -> None:
        with db_session() as conn:
            row = conn.execute("SELECT * FROM profiles WHERE username = ?", (username,)).fetchone()
            profile = row_to_dict(row)
        if profile:
            self.emit("profile_update", profile)

    def _emit_post(self, url: str) -> None:
        with db_session() as conn:
            row = conn.execute("SELECT * FROM posts WHERE url = ?", (url,)).fetchone()
            post = row_to_dict(row)
        if post:
            self.emit("post_update", post)

    def scrape_profiles(self, username: str | None = None) -> None:
        if not self.client.ensure_running():
            raise WebBridgeError("Kimi WebBridge is not running")

        self.client.reset_session()
        self._start_job(username)
        self._set_progress(phase="starting", current_profile=username)

        with db_session() as conn:
            if username:
                rows = conn.execute(
                    "SELECT username FROM profiles WHERE username = ?", (username,)
                ).fetchall()
            else:
                rows = conn.execute("SELECT username FROM profiles").fetchall()
            profiles = [row["username"] for row in rows]

        self._log(f"Starting scrape for {len(profiles)} profile(s)")

        for uname in profiles:
            if self._cancelled():
                self._log("Scrape cancelled by user", "warning")
                break
            try:
                self._scrape_one(uname)
            except Exception as exc:
                self._log(f"Error scraping @{uname}: {exc}", "error")
                self.client.reset_session()
                with db_session() as conn:
                    conn.execute(
                        "UPDATE profiles SET status = 'failed' WHERE username = ?", (uname,)
                    )
                self._emit_profile(uname)

        cancelled = self._cancelled()
        self._finish_job("cancelled" if cancelled else "completed", cancelled=cancelled)
        self._log("Scrape run completed" if not cancelled else "Scrape run cancelled")
        self.client.close_session()

    def _collect_profile_posts(
        self, username: str, expected_count: int
    ) -> dict[str, dict[str, Any]]:
        max_scroll, max_idle, scroll_wait = _scroll_settings()
        all_posts: dict[str, dict[str, Any]] = {}
        idle_streak = 0
        iteration = 0

        self._set_progress(phase="discovering", current_profile=username, current_post=0, total_posts=0)

        while True:
            if self._cancelled():
                break

            prev_count = len(all_posts)
            posts = self.client.evaluate(POSTS_JS)
            if isinstance(posts, list):
                for p in posts:
                    if isinstance(p, dict) and p.get("url"):
                        all_posts[p["url"]] = p

            new_found = len(all_posts) - prev_count
            iteration += 1
            self._log(
                f"[{username}] Scroll {iteration}: {len(all_posts)} posts/reels (+{new_found})"
            )

            if new_found == 0:
                idle_streak += 1
            else:
                idle_streak = 0

            stop_reason = should_stop_scrolling(
                found_count=len(all_posts),
                expected_count=expected_count,
                idle_streak=idle_streak,
                iteration=iteration,
                max_iterations=max_scroll,
                max_idle=max_idle,
            )
            if stop_reason:
                if stop_reason == "reached_expected_count":
                    self._log(f"[{username}] Reached profile post count ({expected_count})")
                elif stop_reason == "idle_limit":
                    self._log(
                        f"[{username}] No new posts after {idle_streak} scrolls, stopping"
                    )
                elif stop_reason == "max_iterations":
                    self._log(f"[{username}] Hit scroll limit ({max_scroll}), stopping")
                break

            self.client.evaluate(SCROLL_PROFILE_JS)
            time.sleep(scroll_wait)

        return all_posts

    def _scrape_one(self, username: str) -> None:
        if self._cancelled():
            return

        self._set_progress(phase="scraping", current_profile=username)
        with db_session() as conn:
            conn.execute("UPDATE profiles SET status = 'scraping' WHERE username = ?", (username,))
        self._emit_profile(username)

        profile_url = f"https://www.instagram.com/{username}/"
        self._log(f"[{username}] Navigating to profile")
        self.client.navigate(profile_url, new_tab=True, group_title=f"Mirza: {username}")
        time.sleep(PAGE_LOAD_WAIT)

        if self._cancelled():
            return

        stats = self.client.evaluate(PROFILE_JS) or {}
        if not isinstance(stats, dict):
            stats = {}

        expected_posts = int(stats.get("posts_count") or 0)

        with db_session() as conn:
            conn.execute(
                """
                UPDATE profiles SET
                    full_name = ?, bio = ?, posts_count = ?,
                    followers_count = ?, following_count = ?, website = ?,
                    status = 'screenshotting'
                WHERE username = ?
                """,
                (
                    stats.get("full_name") or username,
                    stats.get("bio", ""),
                    expected_posts,
                    stats.get("followers", ""),
                    stats.get("following", ""),
                    stats.get("website", ""),
                    username,
                ),
            )
        self._emit_profile(username)
        self._log(
            f"[{username}] Profile: {expected_posts} posts, "
            f"{stats.get('followers', '')} followers"
        )

        all_posts = self._collect_profile_posts(username, expected_posts)
        self._found += len(all_posts)

        new_count = 0
        now = datetime.now().isoformat()
        with db_session() as conn:
            for post in all_posts.values():
                existing = conn.execute(
                    "SELECT url FROM posts WHERE url = ?", (post["url"],)
                ).fetchone()
                if not existing:
                    conn.execute(
                        """
                        INSERT INTO posts (url, shortcode, username, type, caption, image_url, scraped_at, screenshot_status)
                        VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
                        """,
                        (
                            post["url"],
                            post.get("shortcode", ""),
                            username,
                            post.get("type", "post"),
                            post.get("caption", ""),
                            post.get("imageUrl", ""),
                            now,
                        ),
                    )
                    new_count += 1
        self._log(f"[{username}] Added {new_count} new posts ({len(all_posts)} total visible)")

        if self._cancelled():
            return

        with db_session() as conn:
            rows = conn.execute(
                """
                SELECT url, shortcode, type FROM posts
                WHERE username = ?
                  AND (
                    screenshot_status = 'pending'
                    OR screenshot_status = 'failed'
                    OR (
                      screenshot_status = 'completed'
                      AND type = 'reel'
                      AND (ocr_text IS NULL OR ocr_text = '')
                    )
                  )
                """,
                (username,),
            ).fetchall()
            pending = [dict(row) for row in rows]

        pending_slice = pending if SCRAPE_POST_LIMIT <= 0 else pending[:SCRAPE_POST_LIMIT]
        total = len(pending_slice)
        self._set_progress(phase="screenshotting", total_posts=total, current_post=0)

        profile_failures = 0
        for idx, post in enumerate(pending_slice):
            if self._cancelled():
                break
            failed = self._process_post(username, post, idx + 1, total)
            if failed:
                profile_failures += 1
                self._failures += 1
            else:
                self._processed += 1

        if not self._cancelled():
            with db_session() as conn:
                conn.execute(
                    """
                    UPDATE profiles SET status = 'completed', last_scraped_at = ?
                    WHERE username = ?
                    """,
                    (datetime.now().isoformat(), username),
                )
            self._emit_profile(username)
            notify_scrape_complete(
                {
                    "event": "scrape_complete",
                    "username": username,
                    "posts_found": len(all_posts),
                    "posts_processed": total - profile_failures,
                    "failures": profile_failures,
                    "completed_at": datetime.now().isoformat(),
                }
            )

        self.client.close_tab()
        time.sleep(1)
        self._log(f"[{username}] Profile scrape completed")

    def _process_post(self, username: str, post: dict[str, Any], idx: int, total: int) -> bool:
        if self._cancelled():
            return False

        p_url = post["url"]
        shortcode = post.get("shortcode", "unknown")
        self._set_progress(phase="screenshotting", current_post=idx, total_posts=total)
        self._log(f"[{username}] Post {idx}/{total}: {shortcode}")

        self.client.navigate(p_url, new_tab=False)
        time.sleep(POST_LOAD_WAIT)
        self.client.focus_tab()

        user_dir = SCREENSHOTS_DIR / username
        user_dir.mkdir(parents=True, exist_ok=True)
        save_path = str(user_dir / f"{shortcode}.png")

        shot = capture_post_screenshot(self.client, save_path, post.get("type", "post"))
        if not shot:
            self._log(f"[{username}] Screenshot failed for {shortcode}", "error")
            with db_session() as conn:
                conn.execute(
                    "UPDATE posts SET screenshot_status = 'failed' WHERE url = ?",
                    (p_url,),
                )
            self._emit_post(p_url)
            return True

        ocr_text, _conf = run_ocr(shot)
        relative_path = f"{username}/{shortcode}.png"

        with db_session() as conn:
            conn.execute(
                """
                UPDATE posts SET screenshot_path = ?, ocr_text = ?, ocr_completed_at = ?,
                screenshot_status = 'completed' WHERE url = ?
                """,
                (relative_path, ocr_text, datetime.now().isoformat(), p_url),
            )
        self._emit_post(p_url)
        self._log(f"[{username}] OCR done for {shortcode} ({len(ocr_text)} chars)")
        return False


async def run_scraper_in_executor(
    username: str | None,
    emit: EventCallback,
    queue: "ScrapeQueue | None" = None,
) -> None:
    loop = asyncio.get_running_loop()
    service = ScraperService(emit=emit, queue=queue)
    await loop.run_in_executor(None, service.scrape_profiles, username)
