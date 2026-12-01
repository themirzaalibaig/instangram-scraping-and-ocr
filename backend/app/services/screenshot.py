import logging
import os
import time

import numpy as np
from PIL import Image

from app.config import TAB_FOCUS_WAIT
from app.services.settings_store import get_setting
from app.services.instagram_js import PREPARE_MEDIA_JS
from app.webbridge.client import WebBridgeClient

logger = logging.getLogger("mirza_scraper.screenshot")

MEDIA_SELECTOR_JS = """
(() => {
  let best = null;
  let bestArea = 0;

  const consider = (el) => {
    const r = el.getBoundingClientRect();
    const area = r.width * r.height;
    if (r.width < 120 || r.height < 120) return;
    if (area > bestArea) {
      bestArea = area;
      best = el;
    }
  };

  document.querySelectorAll('video').forEach(consider);
  document.querySelectorAll('img[src*="cdninstagram"], img[src*="fbcdn"]').forEach((img) => {
    const r = img.getBoundingClientRect();
    if (r.width < 150 || r.height < 150) return;
    consider(img);
  });

  if (best) {
    best.setAttribute('data-mirza-media', '1');
    return `${best.tagName.toLowerCase()}[data-mirza-media="1"]`;
  }

  const article = document.querySelector('article');
  if (article) return 'article';
  return 'main';
})()
"""

SELECTOR_FALLBACKS = [
    'video[data-mirza-media="1"]',
    'img[data-mirza-media="1"]',
    "article video",
    "article img[src*='cdninstagram']",
    "main video",
    "article",
    "main",
]


def find_media_selector(client: WebBridgeClient) -> str:
    selector = client.evaluate(MEDIA_SELECTOR_JS)
    if selector and isinstance(selector, str):
        return selector
    return "article"


def prepare_tab_for_capture(client: WebBridgeClient, post_type: str) -> None:
    """Focus tab and start media playback — background tabs render video as black."""
    client.focus_tab()
    focus_wait = float(get_setting("tab_focus_wait", TAB_FOCUS_WAIT))
    time.sleep(focus_wait)
    client.evaluate(PREPARE_MEDIA_JS)
    wait_secs = (
        float(get_setting("reel_screenshot_wait", 2.0))
        if post_type == "reel"
        else float(get_setting("post_screenshot_wait", 0.5))
    )
    logger.info("Waiting %.1fs before screenshot (%s)", wait_secs, post_type)
    time.sleep(wait_secs)


def is_mostly_blank(image: Image.Image) -> bool:
    arr = np.array(image.convert("RGB"))
    h, w, _ = arr.shape
    region = arr[int(h * 0.15) : int(h * 0.85), int(w * 0.15) : int(w * 0.85)]
    if region.size == 0:
        return True
    return float(region.mean()) < 18.0 and float(region.std()) < 15.0


def normalize_aspect(image: Image.Image, post_type: str) -> Image.Image:
    rgb = image.convert("RGB")
    w, h = rgb.size
    if w == 0 or h == 0:
        return rgb

    ratio = w / h
    target = 9 / 16 if post_type == "reel" else 1.0
    tolerance = 0.35

    if abs(ratio - target) <= tolerance:
        return rgb

    if ratio < target:
        new_w = int(h * target)
        canvas = Image.new("RGB", (new_w, h), (0, 0, 0))
        offset = (new_w - w) // 2
        canvas.paste(rgb, (offset, 0))
        return canvas

    new_h = int(w / target)
    canvas = Image.new("RGB", (w, new_h), (0, 0, 0))
    offset = (new_h - h) // 2
    canvas.paste(rgb, (0, offset))
    return canvas


def trim_letterbox_bars(image: Image.Image, margin: int = 4) -> Image.Image:
    rgb = image.convert("RGB")
    arr = np.array(rgb)
    h, w, _ = arr.shape

    top = 0
    for y in range(min(h, 80)):
        row = arr[y]
        if row.std() < 10 and (row.mean() < 20 or row.mean() > 235):
            top = y + 1
        else:
            break

    bottom = h
    for y in range(h - 1, max(top, h - 80), -1):
        row = arr[y]
        if row.std() < 10 and (row.mean() < 20 or row.mean() > 235):
            bottom = y
        else:
            break

    if bottom - top < h * 0.5:
        return rgb

    return rgb.crop((margin, top + margin, w - margin, bottom - margin))


def _take_screenshot(
    client: WebBridgeClient,
    save_path: str,
    post_type: str,
) -> str | None:
    primary = find_media_selector(client)
    selectors = [primary, *[s for s in SELECTOR_FALLBACKS if s != primary]]

    shot_path = None
    for selector in selectors:
        try:
            shot_path = client.screenshot(format="png", selector=selector, path=save_path)
            if shot_path and os.path.exists(shot_path) and os.path.getsize(shot_path) > 5000:
                logger.info(
                    "Screenshot via '%s' (%s bytes)", selector, os.path.getsize(shot_path)
                )
                break
        except Exception as exc:
            logger.warning("Selector '%s' failed: %s", selector, exc)
            shot_path = None

    if not shot_path or not os.path.exists(shot_path):
        shot_path = client.screenshot(format="png", path=save_path)

    if not shot_path or not os.path.exists(shot_path):
        logger.error("Screenshot failed for %s", save_path)
        return None

    return shot_path


def capture_post_screenshot(
    client: WebBridgeClient,
    save_path: str,
    post_type: str = "post",
) -> str | None:
    os.makedirs(os.path.dirname(save_path), exist_ok=True)

    prepare_tab_for_capture(client, post_type)
    shot_path = _take_screenshot(client, save_path, post_type)

    if not shot_path:
        return None

    try:
        with Image.open(shot_path) as img:
            if is_mostly_blank(img):
                logger.warning("Blank screenshot detected, retrying after re-focus")
                prepare_tab_for_capture(client, post_type)
                time.sleep(1.5)
                shot_path = _take_screenshot(client, save_path, post_type)
                if not shot_path:
                    return None
                img = Image.open(shot_path)

            trimmed = trim_letterbox_bars(img)
            normalized = normalize_aspect(trimmed, post_type)
            normalized.save(save_path, format="PNG", optimize=True)
        return save_path
    except Exception as exc:
        logger.error("Post-process failed (%s): %s", post_type, exc)
        return save_path if os.path.exists(save_path) else shot_path
