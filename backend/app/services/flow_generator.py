import json
import logging
import shutil
import time
from pathlib import Path
from urllib.parse import urlparse

from app.config import FLOW_GENERATE_WAIT
from app.services.settings_store import get_setting
from app.webbridge.client import WebBridgeClient, WebBridgeError

logger = logging.getLogger("mirza_scraper.flow_generator")

PAGE_STATE_JS = """
(() => ({
  url: location.href,
  inProject: location.pathname.includes('/project/'),
  title: document.title,
}))()
"""

ENTER_PROJECT_JS = """
(() => {
  if (location.pathname.includes('/project/')) {
    return { ok: true, url: location.href, already: true };
  }
  const link = document.querySelector('a[href*="/project/"]');
  if (!link) {
    return {
      ok: false,
      error: 'No Flow project on this page. Paste your project URL in Settings → Brand flow project URL.',
    };
  }
  const href = link.getAttribute('href') || '';
  const url = href.startsWith('http') ? href : `https://labs.google${href.startsWith('/') ? '' : '/'}${href}`;
  location.href = url;
  return { ok: true, navigating: true, url };
})()
"""

FIND_PROMPT_SELECTOR_JS = """
(() => {
  const isVisible = (el) => {
    if (!el || el.closest('[aria-hidden="true"]')) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 8) return false;
    const style = window.getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none' || style.opacity === '0') {
      return false;
    }
    return rect.bottom > window.innerHeight * 0.35;
  };

  const score = (el) => {
    const rect = el.getBoundingClientRect();
    const label = (
      el.getAttribute('aria-label') ||
      el.getAttribute('placeholder') ||
      el.getAttribute('data-placeholder') ||
      ''
    ).toLowerCase();
    let value = rect.bottom;
    if (label.includes('prompt') || label.includes('describe') || label.includes('what')) {
      value += 2000;
    }
    if (el.isContentEditable) value += 500;
    return value;
  };

  const nodes = Array.from(
    document.querySelectorAll('[contenteditable="true"], textarea, [role="textbox"]')
  ).filter(isVisible);
  nodes.sort((a, b) => score(b) - score(a));
  if (!nodes.length) {
    return { ok: false, error: 'Prompt field not found on Flow page' };
  }

  const el = nodes[0];
  el.setAttribute('data-mirza-flow-prompt', '1');
  el.scrollIntoView({ block: 'center', behavior: 'instant' });
  return { ok: true, selector: '[data-mirza-flow-prompt="1"]', tag: el.tagName };
})()
"""

SWITCH_TO_IMAGE_MODE_JS = """
(() => {
  const buttons = Array.from(document.querySelectorAll('button')).filter(
    (b) => b.offsetParent !== null
  );
  const modeBtn = buttons.find((b) => {
    const text = (b.textContent || '').trim();
    return /\\b(image|vid[eé]o|video)\\b/i.test(text);
  });
  if (!modeBtn) return { ok: true, skipped: true };
  const text = (modeBtn.textContent || '').trim();
  if (/image/i.test(text) && !/vid[eé]o|video/i.test(text)) {
    return { ok: true, already: true };
  }
  modeBtn.click();
  return { ok: true, opened: true };
})()
"""

SELECT_IMAGE_TAB_JS = """
(() => {
  const tab =
    document.querySelector('[id*="trigger-IMAGE"]') ||
    Array.from(document.querySelectorAll('[role="tab"]')).find((el) =>
      /image/i.test(el.textContent || '')
    );
  if (tab) {
    tab.click();
    return { ok: true };
  }
  return { ok: false };
})()
"""

PRESS_ESCAPE_JS = """
(() => {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  return { ok: true };
})()
"""

CLICK_GENERATE_JS = """
(() => {
  const needles = ['arrow_forward', 'Generate', 'Créer', 'Create', 'Run'];
  const buttons = Array.from(document.querySelectorAll('button, [role="button"]')).filter(
    (b) => b.offsetParent !== null
  );
  for (const btn of buttons) {
    const text = (btn.textContent || btn.innerText || '').trim();
    const aria = btn.getAttribute('aria-label') || '';
    if (needles.some((n) => text.includes(n) || aria.includes(n))) {
      if (btn.disabled) return { ok: false, error: 'Generate button is disabled' };
      btn.click();
      return { ok: true, label: text.slice(0, 48) };
    }
  }
  const submit = document.querySelector('button[type="submit"]:not([disabled])');
  if (submit) {
    submit.click();
    return { ok: true, label: 'submit' };
  }
  return { ok: false, error: 'Generate button not found on Flow page' };
})()
"""

ACCEPT_AGENT_JS = """
(() => {
  const labels = ['Accept', 'Accepter', 'Continue', 'Continuer', 'Yes', 'Oui'];
  for (const btn of document.querySelectorAll('button')) {
    if (!btn.offsetParent) continue;
    const text = (btn.textContent || '').trim();
    if (labels.some((l) => text.includes(l))) {
      btn.click();
      return { ok: true, label: text.slice(0, 32) };
    }
  }
  return { ok: false };
})()
"""

FIND_IMAGE_JS = """
(() => {
  const urls = [];
  for (const img of document.querySelectorAll('img')) {
    const src = img.currentSrc || img.src || '';
    if (!src || src.startsWith('data:')) continue;
    const w = img.naturalWidth || img.width || 0;
    const h = img.naturalHeight || img.height || 0;
    const area = w * h;
    if (area < 160000) continue;
    urls.push({ src, area, w, h });
  }
  urls.sort((a, b) => b.area - a.area);
  if (!urls.length) return { ok: false, error: 'No generated image found yet' };
  const best = urls[0];
  return { ok: true, src: best.src, width: best.w, height: best.h };
})()
"""


class FlowGenerationError(Exception):
    pass


def _flow_client() -> WebBridgeClient:
    webbridge_url = get_setting("webbridge_url", "http://127.0.0.1:10086")
    session = get_setting("brand_flow_session", "mirza-brand-flow")
    return WebBridgeClient(session=session, base_url=webbridge_url)


def _flow_host() -> str:
    flow_url = str(get_setting("brand_flow_url", "https://labs.google/fx/tools/flow"))
    parsed = urlparse(flow_url)
    return parsed.netloc or "labs.google"


def _wait_for_project(client: WebBridgeClient, *, timeout: float = 20.0) -> None:
    deadline = time.time() + timeout
    while time.time() < deadline:
        state = client.evaluate(PAGE_STATE_JS)
        if isinstance(state, dict) and state.get("inProject"):
            return
        time.sleep(1.5)
    raise FlowGenerationError(
        "Flow project did not open. Set Settings → Brand flow project URL to your open project link."
    )


def _open_flow_project(client: WebBridgeClient) -> None:
    project_url = str(get_setting("brand_flow_project_url", "") or "").strip()
    landing_url = str(get_setting("brand_flow_url", "https://labs.google/fx/tools/flow") or "").strip()
    group_title = "Mirza Brand Flow"

    if project_url:
        logger.info("Opening Flow project: %s", project_url)
        try:
            client.find_tab(project_url)
        except WebBridgeError:
            try:
                client.find_tab(project_url.rstrip("/"))
            except WebBridgeError:
                client.navigate(project_url, new_tab=True, group_title=group_title)
        _wait_for_project(client)
    else:
        logger.info("Opening Flow landing page: %s", landing_url)
        try:
            client.find_tab(landing_url)
        except WebBridgeError:
            client.navigate(landing_url, new_tab=True, group_title=group_title)
        time.sleep(3)
        state = client.evaluate(PAGE_STATE_JS)
        if isinstance(state, dict) and not state.get("inProject"):
            entered = client.evaluate(ENTER_PROJECT_JS)
            if not isinstance(entered, dict) or not entered.get("ok"):
                raise FlowGenerationError(
                    str(entered.get("error") if isinstance(entered, dict) else entered)
                    or "Could not enter a Flow project. Set brand_flow_project_url in Settings."
                )
            _wait_for_project(client)

    client.focus_tab()
    time.sleep(2)


def _ensure_image_mode(client: WebBridgeClient) -> None:
    switched = client.evaluate(SWITCH_TO_IMAGE_MODE_JS)
    if isinstance(switched, dict) and switched.get("opened"):
        time.sleep(1.5)
        client.evaluate(SELECT_IMAGE_TAB_JS)
        time.sleep(1.0)
        client.evaluate(PRESS_ESCAPE_JS)
        time.sleep(0.5)


def _find_prompt_selector(client: WebBridgeClient, *, attempts: int = 12) -> str:
    for attempt in range(attempts):
        result = client.evaluate(FIND_PROMPT_SELECTOR_JS)
        if isinstance(result, dict) and result.get("ok") and result.get("selector"):
            return str(result["selector"])
        logger.debug("Prompt field not ready (attempt %s/%s)", attempt + 1, attempts)
        time.sleep(1.5)
    raise FlowGenerationError("Prompt field not found on Flow page")


def _submit_prompt(client: WebBridgeClient, prompt: str) -> None:
    selector = _find_prompt_selector(client)
    logger.info("Filling Flow prompt via selector %s", selector)
    fill_result = client.fill(selector, prompt)
    if fill_result.get("ok") is False:
        raise FlowGenerationError(f"Failed to paste prompt into Flow: {fill_result.get('error')}")
    time.sleep(0.8)

    generate = client.evaluate(CLICK_GENERATE_JS)
    if not isinstance(generate, dict) or not generate.get("ok"):
        raise FlowGenerationError(
            str(generate.get("error") if isinstance(generate, dict) else generate)
            or "Failed to click Generate on Flow page"
        )
    logger.info("Clicked Flow generate (%s)", generate.get("label"))

    time.sleep(2.0)
    for _ in range(3):
        accepted = client.evaluate(ACCEPT_AGENT_JS)
        if isinstance(accepted, dict) and accepted.get("ok"):
            logger.info("Accepted Flow agent dialog: %s", accepted.get("label"))
            time.sleep(1.5)
            break
        time.sleep(1.0)


def _download_image(client: WebBridgeClient, output_path: Path, wait_seconds: float) -> Path:
    image_src = None
    polls = max(8, int(wait_seconds / 3))
    for attempt in range(polls):
        probe = client.evaluate(FIND_IMAGE_JS)
        if isinstance(probe, dict) and probe.get("ok") and probe.get("src"):
            image_src = str(probe["src"])
            break
        if attempt == 0:
            time.sleep(wait_seconds)
        else:
            time.sleep(max(2.0, wait_seconds / 4))

    if image_src:
        try:
            import httpx

            headers = {"Referer": f"https://{_flow_host()}/"}
            with httpx.Client(timeout=60.0, follow_redirects=True, headers=headers) as http:
                res = http.get(image_src)
                res.raise_for_status()
                output_path.write_bytes(res.content)
                logger.info("Downloaded Flow image to %s", output_path)
                return output_path
        except Exception as exc:
            logger.warning("Image download failed (%s); falling back to screenshot", exc)

    client.focus_tab()
    shot_path = client.screenshot(path=str(output_path))
    if not shot_path or not Path(shot_path).exists():
        raise FlowGenerationError("Flow generation finished but no image could be captured")
    if Path(shot_path) != output_path:
        shutil.copy2(shot_path, output_path)
    logger.info("Captured Flow screenshot to %s", output_path)
    return output_path


def generate_flow_image(prompt: str, output_path: Path) -> Path:
    wait_seconds = float(get_setting("brand_flow_wait_seconds", FLOW_GENERATE_WAIT))
    client = _flow_client()

    if not client.ensure_running():
        raise FlowGenerationError("Kimi WebBridge is not running or extension is disconnected")

    output_path.parent.mkdir(parents=True, exist_ok=True)

    _open_flow_project(client)
    _ensure_image_mode(client)
    _submit_prompt(client, prompt)

    logger.info("Flow generation started; waiting up to %.1fs for image", wait_seconds)
    return _download_image(client, output_path, wait_seconds)
