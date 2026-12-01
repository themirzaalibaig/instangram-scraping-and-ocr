import json
import logging
from pathlib import Path
from typing import Any

from app.config import BRAND_KIT_PATH

logger = logging.getLogger("mirza_scraper.brand_kit")


def load_brand_kit() -> dict[str, Any]:
    if not BRAND_KIT_PATH.exists():
        return {}
    try:
        with BRAND_KIT_PATH.open(encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, dict) else {}
    except Exception as exc:
        logger.warning("Failed to load brand kit: %s", exc)
        return {}


def save_brand_kit(kit: dict[str, Any]) -> dict[str, Any]:
    BRAND_KIT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with BRAND_KIT_PATH.open("w", encoding="utf-8") as f:
        json.dump(kit, f, indent=2, ensure_ascii=False)
    return kit


def build_flow_prompt(kit: dict[str, Any], post: dict[str, Any]) -> str:
    universal = kit.get("universalPrompt") or {}
    visual = kit.get("visualIdentity") or {}
    layout = kit.get("layout") or {}
    watermark = kit.get("watermark") or {}

    quote = str(post.get("quote") or "").strip()
    highlights = post.get("highlightWords") or post.get("highlight_words") or []
    if isinstance(highlights, str):
        highlights = [highlights]
    highlight_text = ", ".join(str(h) for h in highlights if h)

    style_lines = universal.get("style") or []
    if isinstance(style_lines, list):
        style_block = "\n".join(f"- {line}" for line in style_lines)
    else:
        style_block = str(style_lines)

    colors = universal.get("colors") or {}
    typography = universal.get("typography") or {}
    branding = universal.get("branding") or {}

    canvas = layout.get("canvas") or {}
    width = canvas.get("width", 1080)
    height = canvas.get("height", 1350)

    lines = [
        str(universal.get("system") or "Create a premium minimalist developer quote poster."),
        "",
        f'Quote text: "{quote}"',
        f"Highlight these phrases in {colors.get('highlightText', visual.get('primary', '#FF7E14'))}: {highlight_text}",
        "",
        "Visual style:",
        style_block,
        "",
        "Colors:",
        f"- Background: {colors.get('background', visual.get('background', '#0A0A0A'))}",
        f"- Primary text: {colors.get('primaryText', visual.get('foreground', '#FAFAFA'))}",
        f"- Highlight: {colors.get('highlightText', visual.get('primary', '#FF7E14'))}",
        f"- Accent: {colors.get('secondaryAccent', visual.get('secondary', '#FF1FE1'))}",
        "",
        "Typography:",
        f"- Font: {typography.get('font', visual.get('fontFamily', 'JetBrains Mono'))}",
        f"- Weight: {typography.get('weight', visual.get('fontWeight', 'Bold'))}",
        f"- Layout: {layout.get('orientation', 'portrait')} {width}x{height}, centered, generous negative space",
        "",
        "Watermark (required):",
        f"- {watermark.get('line1', branding.get('watermark', ['Mirza Ali Baig'])[0] if isinstance(branding.get('watermark'), list) else 'Mirza Ali Baig')}",
        f"- {watermark.get('line2', '@themirzaalibiag')} at {watermark.get('position', 'bottom-center')} ~{watermark.get('opacity', 0.4)} opacity",
        "",
        "Hard constraints:",
        "- Typography-only poster. No photos, people, icons, illustrations, or stock imagery.",
        "- Keep the same visual identity; only change quote and highlighted words.",
        "- Instagram-ready portrait poster.",
    ]

    instructions = universal.get("instructions") or []
    if isinstance(instructions, list) and instructions:
        lines.append("")
        lines.append("Additional instructions:")
        for item in instructions:
            lines.append(f"- {item}")

    return "\n".join(lines)


def build_n8n_payload(post: dict[str, Any], *, base_url: str) -> dict[str, Any]:
    image_path = post.get("image_path")
    image_url = None
    if image_path:
        image_url = f"{base_url.rstrip('/')}{image_path}"

    caption_obj = post.get("caption")
    if isinstance(caption_obj, str):
        try:
            caption_obj = json.loads(caption_obj)
        except json.JSONDecodeError:
            caption_obj = {"type": "story", "text": caption_obj}

    hashtags = post.get("hashtags")
    if isinstance(hashtags, str):
        try:
            hashtags = json.loads(hashtags)
        except json.JSONDecodeError:
            hashtags = []

    return {
        "event": "brand_post_ready",
        "post_id": post.get("id"),
        "category": post.get("category"),
        "quote": post.get("quote"),
        "highlight_words": post.get("highlight_words"),
        "caption": caption_obj,
        "hashtags": hashtags or [],
        "flow_prompt": post.get("flow_prompt"),
        "image_url": image_url,
        "image_path": image_path,
        "status": post.get("status"),
    }
