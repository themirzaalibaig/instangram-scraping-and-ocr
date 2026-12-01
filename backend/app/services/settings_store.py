import json
import logging
from pathlib import Path
from typing import Any

from app.config import DATA_DIR

logger = logging.getLogger("mirza_scraper.settings")

SETTINGS_PATH = DATA_DIR / "settings.json"

DEFAULT_SETTINGS: dict[str, Any] = {
    "scrape_scroll_count": 25,
    "scrape_scroll_idle_max": 4,
    "scrape_scroll_wait": 2.5,
    "reel_screenshot_wait": 2.0,
    "post_screenshot_wait": 0.5,
    "tab_focus_wait": 1.0,
    "webbridge_url": "http://127.0.0.1:10086",
    "scrape_webhook_url": "",
    "ai_brand_name": "themirzaalibiag",
    "ai_brand_handle": "mirza",
    "ai_brand_tone": "minimal, dark, premium tech",
    "ai_brand_colors": "#0a0a0a, #3b82f6, #ffffff",
    "ai_system_prompt": (
        "You rewrite competitor Instagram posts into detailed image-generation prompts for our brand. "
        "Return ONLY valid JSON with keys: image_prompt, negative, attach, overlay_logo, overlay_position. "
        "Use attach as an array containing any of: competitor, character, logo. "
        "Never copy competitor logos, faces, or exact text."
    ),
    "ai_prompt_template": (
        "Create an original Instagram {{type}} image for brand {{brand_name}} (@{{brand_handle}}). "
        "Theme from caption: {{caption}}. On-image text from OCR: {{ocr_text}}. "
        "Brand tone: {{brand_tone}}. Brand colors: {{brand_colors}}."
    ),
    "ai_negative_instructions": (
        "no competitor branding, no watermarks, no copied typography, no identical layout"
    ),
    "ai_text_provider": "openrouter",
    "ai_text_model": "openai/gpt-4o-mini",
    "ai_text_api_key": "",
    "ai_text_base_url": "",
    "ai_image_enabled": False,
    "ai_image_provider": "openai",
    "ai_image_model": "dall-e-3",
    "ai_image_api_key": "",
    "ai_image_size": "1024x1024",
    "ai_attach_competitor": True,
    "ai_attach_character": True,
    "ai_attach_logo": False,
    "ai_overlay_logo_default": True,
    "ai_overlay_position_default": "bottom-right",
    "ai_mcp_enabled": False,
    "ai_mcp_servers_json": "[]",
    "ai_providers_json": "[]",
    "brand_character_enabled": True,
    "brand_webhook_url": "",
    "brand_public_base_url": "http://127.0.0.1:8000",
    "brand_flow_url": "https://labs.google/fx/tools/flow",
    "brand_flow_project_url": "",
    "brand_flow_session": "mirza-brand-flow",
    "brand_flow_wait_seconds": 25,
    "brand_queue_min_pending": 3,
    "brand_refill_batch_size": 5,
    "brand_auto_dispatch_n8n": True,
    "brand_daily_enabled": False,
    "brand_daily_hour_utc": 9,
}

LEGACY_SETTING_MAP: dict[str, str] = {
    "flow_brand_name": "ai_brand_name",
    "flow_brand_handle": "ai_brand_handle",
    "flow_brand_tone": "ai_brand_tone",
    "flow_brand_colors": "ai_brand_colors",
    "flow_prompt_template": "ai_prompt_template",
    "flow_negative_instructions": "ai_negative_instructions",
    "flow_overlay_logo_default": "ai_overlay_logo_default",
    "flow_overlay_position_default": "ai_overlay_position_default",
}

SETTING_KEYS = frozenset(DEFAULT_SETTINGS.keys())


def _apply_legacy_keys(merged: dict[str, Any], stored: dict[str, Any]) -> None:
    for legacy_key, new_key in LEGACY_SETTING_MAP.items():
        if legacy_key in stored and new_key not in stored:
            merged[new_key] = stored[legacy_key]


def load_settings() -> dict[str, Any]:
    if not SETTINGS_PATH.exists():
        return dict(DEFAULT_SETTINGS)
    try:
        with SETTINGS_PATH.open(encoding="utf-8") as f:
            stored = json.load(f)
        merged = dict(DEFAULT_SETTINGS)
        if isinstance(stored, dict):
            _apply_legacy_keys(merged, stored)
            for key, value in stored.items():
                if key in SETTING_KEYS:
                    merged[key] = value
        return merged
    except Exception as exc:
        logger.warning("Failed to load settings: %s", exc)
        return dict(DEFAULT_SETTINGS)


def save_settings(updates: dict[str, Any]) -> dict[str, Any]:
    current = load_settings()
    for key, value in updates.items():
        if key in SETTING_KEYS:
            current[key] = value
    SETTINGS_PATH.parent.mkdir(parents=True, exist_ok=True)
    with SETTINGS_PATH.open("w", encoding="utf-8") as f:
        json.dump(current, f, indent=2)
    return current


def get_setting(key: str, default: Any = None) -> Any:
    return load_settings().get(key, default)
