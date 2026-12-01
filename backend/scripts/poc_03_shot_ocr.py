#!/usr/bin/env python3
"""PoC 03: Element screenshot + ocrmac OCR."""

import json
import os
import sys
import time
import urllib.request

WEBBRIDGE_URL = "http://127.0.0.1:10086"
SESSION = "mirza-poc-03"
POST_URL = sys.argv[1] if len(sys.argv) > 1 else "https://www.instagram.com/p/DExample/"
OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "data", "poc")


def command(action: str, args: dict | None = None) -> dict | None:
    payload = {"action": action, "args": args or {}, "session": SESSION}
    req = urllib.request.Request(
        f"{WEBBRIDGE_URL}/command",
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=90) as resp:
        return json.loads(resp.read().decode())


def unwrap_path(res: dict) -> str | None:
    data = res.get("data", res)
    if isinstance(data, dict):
        return data.get("path")
    return None


def find_article_selector() -> str:
    res = command(
        "evaluate",
        {
            "code": """
(() => {
  const article = document.querySelector('article');
  if (article) return 'article';
  const main = document.querySelector('main article, main div[role="presentation"]');
  if (main) return 'main article, main div[role="presentation"]';
  return 'main';
})()
"""
        },
    )
    data = res.get("data", res) if res else {}
    if isinstance(data, dict) and data.get("value"):
        return str(data["value"])
    return "article"


def run_ocr(image_path: str) -> tuple[str, float]:
    try:
        from ocrmac import ocrmac

        annotations = ocrmac.OCR(image_path).recognize()
        lines = []
        confidences = []
        for item in annotations:
            if len(item) >= 2:
                lines.append(str(item[0]))
                if len(item) >= 3 and isinstance(item[2], (int, float)):
                    confidences.append(float(item[2]))
        text = "\n".join(lines).strip()
        avg_conf = sum(confidences) / len(confidences) if confidences else 0.0
        return text, avg_conf
    except ImportError:
        print("ocrmac not installed — run: uv pip install ocrmac")
        return "", 0.0


def main() -> int:
    global POST_URL
    os.makedirs(OUT_DIR, exist_ok=True)

    if "DExample" in POST_URL:
        print("Fetching first post from profile nullf.eelings...")
        command("navigate", {"url": "https://www.instagram.com/nullf.eelings/", "newTab": True, "group_title": "Mirza PoC OCR"})
        time.sleep(6)
        posts_res = command(
            "evaluate",
            {
                "code": """
(() => {
  const a = document.querySelector('a[href*="/p/"], a[href*="/reel/"]');
  return a ? a.href : null;
})()
"""
            },
        )
        data = posts_res.get("data", {}) if posts_res else {}
        post_url = data.get("value") if isinstance(data, dict) else None
        if not post_url:
            print("FAIL: Could not find a post link on profile")
            return 1
        POST_URL = post_url
        command("close_tab")
        time.sleep(1)

    print(f"Opening post: {POST_URL}")
    command("navigate", {"url": POST_URL, "newTab": True, "group_title": "Mirza PoC OCR"})
    time.sleep(5)

    selector = find_article_selector()
    print(f"Screenshot selector: {selector}")

    out_path = os.path.join(OUT_DIR, "poc_post.png")
    shot = command("screenshot", {"format": "png", "selector": selector, "path": out_path})
    path = unwrap_path(shot or {}) or out_path
    print(f"Screenshot saved: {path} ({os.path.getsize(path) if os.path.exists(path) else 0} bytes)")

    text, conf = run_ocr(path)
    print(f"\n=== OCR ({len(text)} chars, avg conf {conf:.2f}) ===")
    print(text[:500] or "(empty)")

    command("close_tab")
    if not os.path.exists(path):
        print("FAIL: screenshot missing")
        return 1
    print("\nPASS: poc_03_shot_ocr")
    return 0


if __name__ == "__main__":
    sys.exit(main())
