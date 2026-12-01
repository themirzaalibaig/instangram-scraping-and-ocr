import json
import logging
import random
import re
from typing import Any

import httpx

from app.db import db_session
from app.services.brand_kit import build_flow_prompt, load_brand_kit
from app.services.brand_posts import STATUS_PENDING, _utc_now, get_stats
from app.services.settings_store import get_setting, load_settings

logger = logging.getLogger("mirza_scraper.brand_refill")

CATEGORY_MAP = {
    "developerHumor": "developer-humor",
    "startupReality": "startup-reality",
    "aiAndCoding": "ai",
    "freelancerLife": "freelancer-life",
    "programmerTruths": "programming-truth",
}

FALLBACK_QUOTES: dict[str, list[dict[str, str]]] = {
    "developer-humor": [
        {
            "quote": "I wrote clean code. The compiler wrote the reality check.",
            "highlights": "clean code,reality check",
        }
    ],
    "startup-reality": [
        {
            "quote": "We shipped fast. Documentation shipped never.",
            "highlights": "shipped fast,shipped never",
        }
    ],
    "ai": [
        {
            "quote": "AI wrote the function. I wrote the apology email.",
            "highlights": "AI,apology email",
        }
    ],
    "programming-truth": [
        {
            "quote": "It works on my machine is not a deployment strategy.",
            "highlights": "my machine,deployment strategy",
        }
    ],
    "debugging": [
        {
            "quote": "The bug was reproducible. Just not when anyone was watching.",
            "highlights": "reproducible,anyone was watching",
        }
    ],
}


def _pick_category(kit: dict[str, Any]) -> str:
    strategy = kit.get("contentStrategy") or {}
    weights: list[tuple[str, float]] = []
    for key, value in strategy.items():
        category = CATEGORY_MAP.get(key, key.replace("_", "-"))
        match = re.search(r"(\d+)", str(value))
        weight = float(match.group(1)) if match else 1.0
        weights.append((category, weight))
    if not weights:
        return "developer-humor"
    total = sum(w for _, w in weights)
    roll = random.uniform(0, total)
    upto = 0.0
    for category, weight in weights:
        upto += weight
        if roll <= upto:
            return category
    return weights[-1][0]


def _hashtag_pool(kit: dict[str, Any], category: str) -> list[str]:
    pools = kit.get("hashtags") or {}
    if category.startswith("debug"):
        return list(pools.get("debugging") or pools.get("developer") or [])
    if category.startswith("startup"):
        return list(pools.get("startup") or pools.get("developer") or [])
    if category == "ai":
        return list(pools.get("ai") or pools.get("developer") or [])
    return list(pools.get("developer") or [])


def _resolve_text_settings() -> tuple[str, str, str, str]:
    settings = load_settings()
    provider = str(settings.get("ai_text_provider") or "openrouter")
    model = str(settings.get("ai_text_model") or "openai/gpt-4o-mini")
    api_key = str(settings.get("ai_text_api_key") or "")
    base_url = str(settings.get("ai_text_base_url") or "https://openrouter.ai/api/v1")
    if provider == "openai-compatible" and settings.get("ai_text_base_url"):
        base_url = str(settings.get("ai_text_base_url"))
    elif provider == "openrouter":
        base_url = "https://openrouter.ai/api/v1"
    elif provider == "openai":
        base_url = "https://api.openai.com/v1"
    return provider, model, api_key, base_url.rstrip("/")


def _generate_with_ai(category: str, kit: dict[str, Any], next_id: int) -> dict[str, Any] | None:
    _, model, api_key, base_url = _resolve_text_settings()
    if not api_key:
        return None

    brand = kit.get("brand") or {}
    framework = kit.get("captionFramework") or {}
    prompt = f"""Generate ONE new Instagram developer quote post as JSON only.

Brand: {brand.get('name', 'Mirza Ali Baig')}
Category: {category}
Caption style: {framework.get('type', 'story')}
Caption formula: {', '.join(framework.get('formula') or [])}

Return JSON with keys:
- quote (string, max 120 chars)
- highlightWords (array of 1-3 short phrases from the quote)
- caption (object with type and text; text is multi-paragraph story caption ending with a question)
- hashtags (array of 5 hashtags)

Tone: minimal, dark, premium developer humor. No emojis."""

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    body = {
        "model": model,
        "messages": [
            {"role": "system", "content": "Return only valid JSON. No markdown."},
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.9,
    }
    try:
        with httpx.Client(timeout=60.0) as client:
            res = client.post(f"{base_url}/chat/completions", headers=headers, json=body)
            res.raise_for_status()
            data = res.json()
        content = data["choices"][0]["message"]["content"]
        if "```" in content:
            match = re.search(r"```(?:json)?\s*([\s\S]*?)```", content)
            if match:
                content = match.group(1)
        parsed = json.loads(content.strip())
        if not isinstance(parsed, dict):
            return None
        parsed["id"] = next_id
        parsed["category"] = category
        if "highlightWords" not in parsed and "highlight_words" in parsed:
            parsed["highlightWords"] = parsed["highlight_words"]
        if not parsed.get("hashtags"):
            parsed["hashtags"] = _hashtag_pool(kit, category)[:5]
        return parsed
    except Exception as exc:
        logger.warning("AI refill failed: %s", exc)
        return None


def _generate_fallback(category: str, kit: dict[str, Any], next_id: int) -> dict[str, Any]:
    pool = FALLBACK_QUOTES.get(category) or FALLBACK_QUOTES["developer-humor"]
    item = random.choice(pool)
    highlights = [part.strip() for part in item["highlights"].split(",") if part.strip()]
    caption_text = (
        f"{item['quote']}\n\nEvery developer has a version of this story.\n\n"
        "What's yours?"
    )
    return {
        "id": next_id,
        "category": category,
        "quote": item["quote"],
        "highlightWords": highlights,
        "caption": {"type": "story", "text": caption_text},
        "hashtags": _hashtag_pool(kit, category)[:5],
    }


def generate_posts(count: int) -> list[dict[str, Any]]:
    kit = load_brand_kit()
    stats = get_stats()
    next_id = int(stats["next_id"])
    created: list[dict[str, Any]] = []

    for _ in range(max(1, count)):
        category = _pick_category(kit)
        item = _generate_with_ai(category, kit, next_id) or _generate_fallback(category, kit, next_id)
        flow_prompt = build_flow_prompt(kit, item)
        with db_session() as conn:
            conn.execute(
                """
                INSERT INTO brand_posts (
                    id, category, quote, highlight_words, caption, hashtags,
                    flow_prompt, status, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    next_id,
                    item.get("category"),
                    item.get("quote"),
                    json.dumps(item.get("highlightWords") or []),
                    json.dumps(item.get("caption") or {}),
                    json.dumps(item.get("hashtags") or []),
                    flow_prompt,
                    STATUS_PENDING,
                    _utc_now(),
                ),
            )
        created.append({**item, "flow_prompt": flow_prompt, "status": STATUS_PENDING})
        next_id += 1

    logger.info("Generated %s brand posts", len(created))
    return created


def ensure_queue(min_pending: int | None = None) -> dict[str, Any]:
    threshold = min_pending if min_pending is not None else int(
        get_setting("brand_queue_min_pending", 3) or 3
    )
    batch = int(get_setting("brand_refill_batch_size", 5) or 5)
    pending = get_stats()["pending"]
    generated = 0
    if pending < threshold:
        need = max(batch, threshold - pending)
        generate_posts(need)
        generated = need
    return {"pending_before": pending, "generated": generated, "stats": get_stats()}
