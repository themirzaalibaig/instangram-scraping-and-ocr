import json
import logging
from pathlib import Path
from typing import Any

from app.config import BRAND_ASSETS_DIR

logger = logging.getLogger("mirza_scraper.brand_assets")

MANIFEST_PATH = BRAND_ASSETS_DIR / "manifest.json"
ALLOWED_KINDS = frozenset({"logo", "character", "pattern"})


def _default_manifest() -> dict[str, str | None]:
    return {"logo": None, "character": None, "pattern": None}


def load_manifest() -> dict[str, str | None]:
    if not MANIFEST_PATH.exists():
        return _default_manifest()
    try:
        with MANIFEST_PATH.open(encoding="utf-8") as f:
            data = json.load(f)
        merged = _default_manifest()
        if isinstance(data, dict):
            for key in ALLOWED_KINDS:
                value = data.get(key)
                if isinstance(value, str) and value.strip():
                    merged[key] = value.strip()
        return merged
    except Exception as exc:
        logger.warning("Failed to load brand manifest: %s", exc)
        return _default_manifest()


def save_manifest(manifest: dict[str, str | None]) -> dict[str, str | None]:
    BRAND_ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    payload = _default_manifest()
    for key in ALLOWED_KINDS:
        value = manifest.get(key)
        if isinstance(value, str) and value.strip():
            payload[key] = value.strip()
    with MANIFEST_PATH.open("w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)
    return payload


def resolve_asset_path(kind: str) -> Path | None:
    if kind not in ALLOWED_KINDS:
        return None
    filename = load_manifest().get(kind)
    if not filename:
        return None
    path = BRAND_ASSETS_DIR / filename
    return path if path.is_file() else None


def asset_public_url(kind: str) -> str | None:
    filename = load_manifest().get(kind)
    if not filename:
        return None
    return f"/brand_assets/{filename}"


def list_assets() -> dict[str, Any]:
    manifest = load_manifest()
    items: dict[str, Any] = {}
    for kind in sorted(ALLOWED_KINDS):
        filename = manifest.get(kind)
        path = BRAND_ASSETS_DIR / filename if filename else None
        items[kind] = {
            "filename": filename,
            "url": asset_public_url(kind),
            "exists": bool(path and path.is_file()),
        }
    return {"manifest": manifest, "assets": items}


def set_asset_file(kind: str, filename: str) -> dict[str, str | None]:
    if kind not in ALLOWED_KINDS:
        raise ValueError(f"Unknown brand asset kind: {kind}")
    manifest = load_manifest()
    manifest[kind] = filename
    return save_manifest(manifest)
