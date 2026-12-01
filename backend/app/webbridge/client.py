import logging
import subprocess
import time
from typing import Any

import httpx

from app.config import WEBBRIDGE_BIN, WEBBRIDGE_SESSION, WEBBRIDGE_URL

logger = logging.getLogger("mirza_scraper.webbridge")


class WebBridgeError(Exception):
    pass


class WebBridgeClient:
    def __init__(
        self,
        session: str = WEBBRIDGE_SESSION,
        base_url: str | None = None,
        recover_url: str | None = None,
    ) -> None:
        self.session = session
        self.base_url = (base_url or WEBBRIDGE_URL).rstrip("/")
        self.recover_url = recover_url

    def ensure_running(self) -> bool:
        try:
            with httpx.Client(timeout=3.0) as client:
                res = client.get(f"{self.base_url}/status")
                status = res.json()
                if status.get("running"):
                    if not status.get("extension_connected"):
                        logger.warning("WebBridge running but extension not connected")
                    return True
        except Exception:
            pass

        logger.info("Starting Kimi WebBridge daemon...")
        try:
            subprocess.run([WEBBRIDGE_BIN, "start"], check=False, capture_output=True)
            time.sleep(3)
            with httpx.Client(timeout=3.0) as client:
                res = client.get(f"{self.base_url}/status")
                status = res.json()
                return bool(status.get("running"))
        except Exception as exc:
            logger.error("Failed to start WebBridge: %s", exc)
            return False

    @staticmethod
    def _is_stale_tab_error(data: dict[str, Any]) -> bool:
        err = data.get("error")
        text = ""
        if isinstance(err, dict):
            text = f"{err.get('code', '')} {err.get('message', '')}"
        else:
            text = str(err)
        lower = text.lower()
        return "no tab with given id" in lower or "tab not found" in lower

    def reset_session(self) -> None:
        """Clear stale tab references from a prior scrape run."""
        if self.recover_url:
            logger.info(
                "Recovering WebBridge session '%s' via navigate", self.session
            )
            try:
                self.navigate(self.recover_url, new_tab=False)
                time.sleep(3)
                return
            except WebBridgeError as exc:
                logger.warning("Navigate recovery failed: %s", exc)

        logger.info("Resetting WebBridge session '%s'", self.session)
        self.close_session()
        time.sleep(0.8)

    def command(
        self,
        action: str,
        args: dict[str, Any] | None = None,
        timeout: float = 90.0,
        *,
        _retried: bool = False,
        _gateway_retries: int = 0,
    ) -> dict[str, Any]:
        payload = {"action": action, "args": args or {}, "session": self.session}
        try:
            with httpx.Client(timeout=timeout) as client:
                res = client.post(f"{self.base_url}/command", json=payload)
                res.raise_for_status()
                data = res.json()
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code == 502 and _gateway_retries < 4:
                delay = 2 * (_gateway_retries + 1)
                logger.warning(
                    "WebBridge 502 on '%s' — retrying in %ss (%s/4)",
                    action,
                    delay,
                    _gateway_retries + 1,
                )
                time.sleep(delay)
                return self.command(
                    action,
                    args,
                    timeout,
                    _retried=_retried,
                    _gateway_retries=_gateway_retries + 1,
                )
            raise WebBridgeError(f"WebBridge command '{action}' failed: {exc}") from exc
        except Exception as exc:
            raise WebBridgeError(f"WebBridge command '{action}' failed: {exc}") from exc

        if data.get("ok") is False or (data.get("ok") is None and "error" in data):
            if not _retried and self._is_stale_tab_error(data):
                logger.warning(
                    "Stale tab on '%s' — resetting session and retrying once", action
                )
                self.reset_session()
                return self.command(
                    action,
                    args,
                    timeout,
                    _retried=True,
                    _gateway_retries=_gateway_retries,
                )
            raise WebBridgeError(str(data.get("error", data)))

        return data

    @staticmethod
    def unwrap_value(response: dict[str, Any]) -> Any:
        data = response.get("data", response)
        if isinstance(data, dict) and "value" in data:
            return data["value"]
        return data

    @staticmethod
    def unwrap_path(response: dict[str, Any]) -> str | None:
        data = response.get("data", response)
        if isinstance(data, dict):
            return data.get("path")
        return None

    def navigate(
        self,
        url: str,
        *,
        new_tab: bool = True,
        group_title: str | None = None,
    ) -> dict[str, Any]:
        args: dict[str, Any] = {"url": url, "newTab": new_tab}
        if group_title:
            args["group_title"] = group_title
        return self.command("navigate", args)

    def find_tab(self, url: str, *, active: bool = False) -> dict[str, Any]:
        args: dict[str, Any] = {"url": url}
        if active:
            args["active"] = True
        return self.command("find_tab", args)

    def list_tabs(self) -> dict[str, Any]:
        return self.command("list_tabs")

    def evaluate(self, code: str) -> Any:
        return self.unwrap_value(self.command("evaluate", {"code": code}))

    def screenshot(
        self,
        *,
        format: str = "png",
        selector: str | None = None,
        path: str | None = None,
    ) -> str | None:
        args: dict[str, Any] = {"format": format}
        if selector:
            args["selector"] = selector
        if path:
            args["path"] = path
        return self.unwrap_path(self.command("screenshot", args))

    def fill(self, selector: str, value: str) -> dict[str, Any]:
        return self.command("fill", {"selector": selector, "value": value})

    def click(self, selector: str) -> dict[str, Any]:
        return self.command("click", {"selector": selector})

    def snapshot(self) -> dict[str, Any]:
        return self.command("snapshot")

    def close_tab(self) -> None:
        try:
            self.command("close_tab")
        except WebBridgeError as exc:
            logger.warning("close_tab failed: %s", exc)

    def focus_tab(self) -> None:
        """Bring the current tab to the foreground so video/reels actually render."""
        try:
            self.command("cdp", {"method": "Page.bringToFront"})
            self.command(
                "cdp",
                {
                    "method": "Emulation.setFocusEmulationEnabled",
                    "params": {"enabled": True},
                },
            )
        except WebBridgeError as exc:
            logger.warning("focus_tab failed: %s", exc)

    def close_session(self) -> None:
        try:
            self.command("close_session")
        except WebBridgeError as exc:
            logger.warning("close_session failed: %s", exc)
