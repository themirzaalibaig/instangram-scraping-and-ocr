import logging
import sqlite3
import threading
from contextlib import contextmanager
from typing import Any, Generator

from app.config import DB_PATH, LOG_FILE_PATH, ensure_dirs

ensure_dirs()

_db_lock = threading.Lock()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[
        logging.FileHandler(LOG_FILE_PATH),
        logging.StreamHandler(),
    ],
)
logger = logging.getLogger("mirza_scraper")


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


@contextmanager
def db_session() -> Generator[sqlite3.Connection, None, None]:
    with _db_lock:
        conn = get_connection()
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()


def init_db() -> None:
    with db_session() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS profiles (
                username TEXT PRIMARY KEY,
                full_name TEXT,
                bio TEXT,
                posts_count INTEGER DEFAULT 0,
                followers_count TEXT,
                following_count TEXT,
                website TEXT,
                last_scraped_at TEXT,
                status TEXT DEFAULT 'pending'
            );

            CREATE TABLE IF NOT EXISTS posts (
                url TEXT PRIMARY KEY,
                shortcode TEXT,
                username TEXT,
                type TEXT,
                caption TEXT,
                image_url TEXT,
                screenshot_path TEXT,
                ocr_text TEXT,
                scraped_at TEXT,
                ocr_completed_at TEXT,
                screenshot_status TEXT DEFAULT 'pending'
            );

            CREATE TABLE IF NOT EXISTS scrape_jobs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT,
                started_at TEXT NOT NULL,
                finished_at TEXT,
                posts_found INTEGER DEFAULT 0,
                posts_processed INTEGER DEFAULT 0,
                failures INTEGER DEFAULT 0,
                status TEXT DEFAULT 'running',
                cancelled INTEGER DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS ai_jobs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                shortcode TEXT NOT NULL,
                job_type TEXT DEFAULT 'prompt',
                status TEXT DEFAULT 'queued',
                prompt_used TEXT,
                prompt_source TEXT,
                provider TEXT,
                model TEXT,
                output_paths TEXT,
                error TEXT,
                created_at TEXT NOT NULL,
                started_at TEXT,
                finished_at TEXT
            );
            """
        )
        _migrate_ai_jobs(conn)
        _migrate_brand_posts(conn)
    logger.info("Database initialized at %s", DB_PATH)


def _migrate_brand_posts(conn: sqlite3.Connection) -> None:
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS brand_posts (
            id INTEGER PRIMARY KEY,
            category TEXT,
            quote TEXT NOT NULL,
            highlight_words TEXT,
            caption TEXT,
            hashtags TEXT,
            flow_prompt TEXT,
            image_path TEXT,
            status TEXT DEFAULT 'pending',
            n8n_execution_id TEXT,
            platform TEXT,
            platform_post_id TEXT,
            error TEXT,
            created_at TEXT NOT NULL,
            dispatched_at TEXT,
            uploaded_at TEXT
        )
        """
    )


def _migrate_ai_jobs(conn: sqlite3.Connection) -> None:
    tables = {
        row[0]
        for row in conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table'"
        ).fetchall()
    }
    if "flow_jobs" in tables and "ai_jobs" not in tables:
        conn.execute("ALTER TABLE flow_jobs RENAME TO ai_jobs")
        tables.add("ai_jobs")
        tables.discard("flow_jobs")

    if "ai_jobs" not in tables:
        return

    cols = {row[1] for row in conn.execute("PRAGMA table_info(ai_jobs)")}
    if "job_type" not in cols:
        conn.execute("ALTER TABLE ai_jobs ADD COLUMN job_type TEXT DEFAULT 'prompt'")
    if "prompt_source" not in cols:
        conn.execute("ALTER TABLE ai_jobs ADD COLUMN prompt_source TEXT")
    if "provider" not in cols:
        conn.execute("ALTER TABLE ai_jobs ADD COLUMN provider TEXT")
    if "model" not in cols:
        conn.execute("ALTER TABLE ai_jobs ADD COLUMN model TEXT")
    if "output_paths" not in cols:
        conn.execute("ALTER TABLE ai_jobs ADD COLUMN output_paths TEXT")
    if "diagnostics_json" not in cols:
        conn.execute("ALTER TABLE ai_jobs ADD COLUMN diagnostics_json TEXT")


def row_to_dict(row: sqlite3.Row | None) -> dict[str, Any] | None:
    if row is None:
        return None
    return dict(row)
