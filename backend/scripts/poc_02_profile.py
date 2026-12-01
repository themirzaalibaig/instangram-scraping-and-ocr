#!/usr/bin/env python3
"""PoC 02: Scrape Instagram profile stats and visible posts/reels."""

import json
import sys
import time
import urllib.request

WEBBRIDGE_URL = "http://127.0.0.1:10086"
SESSION = "mirza-poc-02"
USERNAME = sys.argv[1] if len(sys.argv) > 1 else "nullf.eelings"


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


def unwrap_evaluate(res: dict):
    data = res.get("data", res)
    if isinstance(data, dict) and "value" in data:
        return data["value"]
    if isinstance(data, dict):
        return data
    return res


PROFILE_JS = """
(() => {
  const out = { username: '', full_name: '', bio: '', posts_count: 0, followers: '', following: '', website: '' };
  try {
    const header = document.querySelector('header') || document.querySelector('section');
    if (!header) return out;

    const metaSpans = Array.from(document.querySelectorAll('header span, section span'));
    for (const s of metaSpans) {
      const t = (s.textContent || '').trim();
      if (t.includes('followers')) out.followers = t.replace(/followers/i, '').trim();
      if (t.includes('following')) out.following = t.replace(/following/i, '').trim();
      if (/^\\d[\\d,\\.]*$/.test(t) && !out.posts_count) out.posts_count = parseInt(t.replace(/,/g, ''), 10) || 0;
    }

    const h1 = document.querySelector('header h1, section h1, header h2, section h2');
    if (h1) out.full_name = h1.textContent?.trim() || '';

    const bioEl = document.querySelector('header span[dir="auto"], section span[dir="auto"]');
    if (bioEl && (bioEl.textContent || '').length < 300) out.bio = bioEl.textContent?.trim() || '';

    const link = document.querySelector('header a[href*="l.instagram"], section a[rel*="nofollow"]');
    if (link) out.website = link.getAttribute('href') || '';

    const title = document.title || '';
    const m = title.match(/\\(@([^)]+)\\)/);
    if (m) out.username = m[1];
  } catch (e) {
    out.error = String(e);
  }
  return out;
})()
"""

POSTS_JS = """
(() => {
  const seen = new Set();
  const posts = [];
  const links = Array.from(document.querySelectorAll('a[href]'));
  for (const a of links) {
    const href = a.getAttribute('href') || '';
    const isReel = href.includes('/reel/');
    const isPost = href.includes('/p/');
    if (!isReel && !isPost) continue;
    const match = href.match(isReel ? /\\/reel\\/([^\\/\\?]+)/ : /\\/p\\/([^\\/\\?]+)/);
    if (!match) continue;
    const shortcode = match[1];
    const url = isReel
      ? `https://www.instagram.com/reel/${shortcode}/`
      : `https://www.instagram.com/p/${shortcode}/`;
    if (seen.has(url)) continue;
    seen.add(url);
    const img = a.querySelector('img');
    posts.push({
      url,
      shortcode,
      type: isReel ? 'reel' : 'post',
      caption: img?.getAttribute('alt') || '',
      imageUrl: img?.getAttribute('src') || '',
    });
  }
  return posts;
})()
"""


def main() -> int:
    url = f"https://www.instagram.com/{USERNAME}/"
    print(f"Navigating to {url}")
    command("navigate", {"url": url, "newTab": True, "group_title": f"Mirza: {USERNAME}"})
    time.sleep(8)

    profile_res = command("evaluate", {"code": PROFILE_JS})
    profile = unwrap_evaluate(profile_res or {})
    print("\n=== Profile stats ===")
    print(json.dumps(profile, indent=2))

    all_posts: dict[str, dict] = {}
    for i in range(3):
        posts_res = command("evaluate", {"code": POSTS_JS})
        posts = unwrap_evaluate(posts_res or {})
        if isinstance(posts, list):
            for p in posts:
                all_posts[p["url"]] = p
        command("evaluate", {"code": "window.scrollBy(0, 1200);"})
        time.sleep(2)
        print(f"Scroll {i + 1}: {len(all_posts)} unique posts/reels")

    print("\n=== Posts sample (first 5) ===")
    for p in list(all_posts.values())[:5]:
        print(json.dumps(p, indent=2))

    command("close_tab")
    if not all_posts:
        print("WARN: No posts found — IG DOM may have changed or login required")
        return 1
    print("\nPASS: poc_02_profile")
    return 0


if __name__ == "__main__":
    sys.exit(main())
