import logging
import time

import httpx

from app.services.settings_store import get_setting

logger = logging.getLogger("mirza_scraper.webbridge_status")

INSTAGRAM_PROBE_JS = """
(() => {
  const login = document.querySelector('a[href*="/accounts/login"]');
  const signup = document.querySelector('a[href*="/accounts/emailsignup"]');
  const profile = document.querySelector('a[href*="/accounts/edit"], svg[aria-label="Home"]');
  if (profile && !login) return { logged_in: true };
  if (login || signup) return { logged_in: false };
  return { logged_in: null };
})()
"""


def get_webbridge_status() -> dict:
    base_url = str(get_setting("webbridge_url", "http://127.0.0.1:10086")).rstrip("/")
    out: dict = {
        "running": False,
        "extension_connected": False,
        "instagram_logged_in": None,
        "webbridge_url": base_url,
        "version": None,
        "extension_version": None,
    }
    try:
        with httpx.Client(timeout=3.0) as client:
            res = client.get(f"{base_url}/status")
            data = res.json()
        out["running"] = bool(data.get("running"))
        out["extension_connected"] = bool(data.get("extension_connected"))
        out["version"] = data.get("version")
        out["extension_version"] = data.get("extension_version")
    except Exception as exc:
        logger.debug("WebBridge status check failed: %s", exc)
        return out

    if out["running"] and out["extension_connected"]:
        out["instagram_logged_in"] = _probe_instagram_login(base_url)
    return out


def _probe_instagram_login(base_url: str) -> bool | None:
    for attempt in range(2):
        try:
            with httpx.Client(timeout=15.0) as client:
                payload = {
                    "action": "evaluate",
                    "args": {"code": INSTAGRAM_PROBE_JS},
                    "session": "mirza-status-probe",
                }
                res = client.post(f"{base_url}/command", json=payload)
                if res.status_code == 502 and attempt == 0:
                    time.sleep(2)
                    continue
                if res.status_code != 200:
                    return None
                data = res.json()
                if not data.get("ok"):
                    return None
                value = data.get("data", {})
                if isinstance(value, dict) and "value" in value:
                    value = value["value"]
                if isinstance(value, dict) and "logged_in" in value:
                    logged = value["logged_in"]
                    return logged if isinstance(logged, bool) else None
        except Exception as exc:
            logger.debug("Instagram probe failed: %s", exc)
            if attempt == 0:
                time.sleep(2)
                continue
    return None
