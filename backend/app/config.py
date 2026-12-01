import os
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
SCREENSHOTS_DIR = DATA_DIR / "screenshots"
AI_OUTPUTS_DIR = DATA_DIR / "ai_outputs"
BRAND_ASSETS_DIR = DATA_DIR / "brand_assets"
BRAND_OUTPUTS_DIR = DATA_DIR / "brand_outputs"
BRAND_KIT_PATH = DATA_DIR / "brand_kit.json"
BRAND_POSTS_SEED_PATH = DATA_DIR / "brand_posts_seed.json"
DB_PATH = DATA_DIR / "instagram_scraper.db"
LOG_FILE_PATH = DATA_DIR / "instagram_scraper.log"

WEBBRIDGE_URL = os.getenv("WEBBRIDGE_URL", "http://127.0.0.1:10086")
WEBBRIDGE_BIN = os.path.expanduser(
    os.getenv("WEBBRIDGE_BIN", "~/.kimi-webbridge/bin/kimi-webbridge")
)
WEBBRIDGE_SESSION = os.getenv("WEBBRIDGE_SESSION", "mirza-instagram-scraper")
API_HOST = os.getenv("API_HOST", "0.0.0.0")
API_PORT = int(os.getenv("API_PORT", "8000"))
CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")

SCRAPE_SCROLL_COUNT = int(os.getenv("SCRAPE_SCROLL_COUNT", "25"))
SCRAPE_SCROLL_IDLE_MAX = int(os.getenv("SCRAPE_SCROLL_IDLE_MAX", "4"))
SCRAPE_SCROLL_WAIT = float(os.getenv("SCRAPE_SCROLL_WAIT", "2.5"))
SCRAPE_POST_LIMIT = int(os.getenv("SCRAPE_POST_LIMIT", "0"))  # 0 = process all pending
PAGE_LOAD_WAIT = float(os.getenv("PAGE_LOAD_WAIT", "6"))
POST_LOAD_WAIT = float(os.getenv("POST_LOAD_WAIT", "5"))
REEL_SCREENSHOT_WAIT = float(os.getenv("REEL_SCREENSHOT_WAIT", "2"))
POST_SCREENSHOT_WAIT = float(os.getenv("POST_SCREENSHOT_WAIT", "0.5"))
TAB_FOCUS_WAIT = float(os.getenv("TAB_FOCUS_WAIT", "1"))
FLOW_GENERATE_WAIT = float(os.getenv("FLOW_GENERATE_WAIT", "25"))

IS_DARWIN = sys.platform == "darwin"

DEFAULT_PROFILES = [
    "nullf.eelings",
    "coder.life.kali",
    "silenttcompiler",
    "codeache_",
    "runtimeemotions",
    "theundefinedhumor",
    "coder_webx",
    "mr.silentmind",
]


def ensure_dirs() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    SCREENSHOTS_DIR.mkdir(parents=True, exist_ok=True)
    AI_OUTPUTS_DIR.mkdir(parents=True, exist_ok=True)
    BRAND_ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    BRAND_OUTPUTS_DIR.mkdir(parents=True, exist_ok=True)
