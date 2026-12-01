#!/usr/bin/env python3
"""PoC 01: Validate WebBridge response envelopes."""

import json
import subprocess
import sys
import time
import urllib.error
import urllib.request

WEBBRIDGE_BIN = "/Users/nabeelpalla/.kimi-webbridge/bin/kimi-webbridge"
WEBBRIDGE_URL = "http://127.0.0.1:10086"
SESSION = "mirza-poc-01"


def ensure_running() -> bool:
    try:
        with urllib.request.urlopen(f"{WEBBRIDGE_URL}/status", timeout=3) as resp:
            status = json.loads(resp.read().decode())
            if status.get("running"):
                print("WebBridge running:", json.dumps(status, indent=2))
                return True
    except Exception:
        pass
    print("Starting WebBridge daemon...")
    subprocess.run([WEBBRIDGE_BIN, "start"], check=False)
    time.sleep(3)
    with urllib.request.urlopen(f"{WEBBRIDGE_URL}/status", timeout=3) as resp:
        status = json.loads(resp.read().decode())
        print("WebBridge status:", json.dumps(status, indent=2))
        return status.get("running", False)


def command(action: str, args: dict | None = None) -> dict | None:
    payload = {"action": action, "args": args or {}, "session": SESSION}
    req = urllib.request.Request(
        f"{WEBBRIDGE_URL}/command",
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=90) as resp:
            raw = resp.read().decode()
            print(f"\n--- {action} raw response ---")
            print(raw)
            return json.loads(raw)
    except urllib.error.HTTPError as e:
        print(f"HTTP error {action}: {e.read().decode()}")
        return None
    except Exception as e:
        print(f"Error {action}: {e}")
        return None


def main() -> int:
    if not ensure_running():
        print("FAIL: WebBridge not running")
        return 1

    nav = command("navigate", {"url": "https://example.com", "newTab": True, "group_title": "Mirza PoC"})
    if not nav:
        return 1

    time.sleep(2)
    ev = command("evaluate", {"code": "(() => ({ title: document.title, h1: document.querySelector('h1')?.textContent }))()"})
    if not ev:
        return 1

    shot = command("screenshot", {"format": "png"})
    if not shot:
        return 1

    print("\n=== Envelope analysis ===")
    for name, res in [("navigate", nav), ("evaluate", ev), ("screenshot", shot)]:
        print(f"{name} keys: {list(res.keys())}")
        if "data" in res:
            print(f"  data keys: {list(res['data'].keys()) if isinstance(res['data'], dict) else type(res['data'])}")

    command("close_tab")
    print("\nPASS: poc_01_webbridge")
    return 0


if __name__ == "__main__":
    sys.exit(main())
