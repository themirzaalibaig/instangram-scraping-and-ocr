import logging
from pathlib import Path

from PIL import Image

from app.services.brand_assets import resolve_asset_path

logger = logging.getLogger("mirza_scraper.ai_compositor")

POSITIONS = frozenset(
    {"top-left", "top-right", "bottom-left", "bottom-right", "center"}
)
MARGIN_RATIO = 0.03
LOGO_MAX_WIDTH_RATIO = 0.22


def overlay_logo(
    image_path: Path,
    *,
    position: str = "top-left",
    logo_path: Path | None = None,
) -> bool:
    """Overlay brand logo onto a generated image in-place. Returns True if applied."""
    pos = position if position in POSITIONS else "top-left"
    logo = logo_path or resolve_asset_path("logo")
    if not logo or not logo.is_file():
        return False
    if not image_path.is_file():
        return False

    try:
        base = Image.open(image_path).convert("RGBA")
        mark = Image.open(logo).convert("RGBA")
    except OSError as exc:
        logger.warning("Compositor could not open images: %s", exc)
        return False

    max_w = max(1, int(base.width * LOGO_MAX_WIDTH_RATIO))
    if mark.width > max_w:
        scale = max_w / mark.width
        mark = mark.resize(
            (max_w, max(1, int(mark.height * scale))),
            Image.Resampling.LANCZOS,
        )

    margin = max(8, int(min(base.width, base.height) * MARGIN_RATIO))
    x, y = _position_xy(base.size, mark.size, pos, margin)
    base.alpha_composite(mark, (x, y))
    base.convert("RGB").save(image_path, format="PNG", optimize=True)
    logger.info("Applied logo overlay at %s → %s", pos, image_path.name)
    return True


def _position_xy(
    base_size: tuple[int, int],
    mark_size: tuple[int, int],
    position: str,
    margin: int,
) -> tuple[int, int]:
    bw, bh = base_size
    mw, mh = mark_size
    if position == "top-right":
        return bw - mw - margin, margin
    if position == "bottom-left":
        return margin, bh - mh - margin
    if position == "bottom-right":
        return bw - mw - margin, bh - mh - margin
    if position == "center":
        return (bw - mw) // 2, (bh - mh) // 2
    return margin, margin
