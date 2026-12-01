from fastapi import APIRouter
from pydantic import BaseModel

from app.services.settings_store import load_settings, save_settings

router = APIRouter(prefix="/api/settings", tags=["settings"])


class SettingsUpdate(BaseModel):
    scrape_scroll_count: int | None = None
    scrape_scroll_idle_max: int | None = None
    scrape_scroll_wait: float | None = None
    reel_screenshot_wait: float | None = None
    post_screenshot_wait: float | None = None
    tab_focus_wait: float | None = None
    webbridge_url: str | None = None
    scrape_webhook_url: str | None = None
    ai_brand_name: str | None = None
    ai_brand_handle: str | None = None
    ai_brand_tone: str | None = None
    ai_brand_colors: str | None = None
    ai_system_prompt: str | None = None
    ai_prompt_template: str | None = None
    ai_negative_instructions: str | None = None
    ai_text_provider: str | None = None
    ai_text_model: str | None = None
    ai_text_api_key: str | None = None
    ai_text_base_url: str | None = None
    ai_image_enabled: bool | None = None
    ai_image_provider: str | None = None
    ai_image_model: str | None = None
    ai_image_api_key: str | None = None
    ai_image_size: str | None = None
    ai_attach_competitor: bool | None = None
    ai_attach_character: bool | None = None
    ai_attach_logo: bool | None = None
    ai_overlay_logo_default: bool | None = None
    ai_overlay_position_default: str | None = None
    ai_mcp_enabled: bool | None = None
    ai_mcp_servers_json: str | None = None
    ai_providers_json: str | None = None
    brand_character_enabled: bool | None = None
    brand_webhook_url: str | None = None
    brand_public_base_url: str | None = None
    brand_flow_url: str | None = None
    brand_flow_session: str | None = None
    brand_flow_wait_seconds: float | None = None
    brand_queue_min_pending: int | None = None
    brand_refill_batch_size: int | None = None
    brand_auto_dispatch_n8n: bool | None = None
    brand_daily_enabled: bool | None = None
    brand_daily_hour_utc: int | None = None


@router.get("")
def get_settings() -> dict:
    return load_settings()


@router.patch("")
def update_settings(body: SettingsUpdate) -> dict:
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    return save_settings(updates)
