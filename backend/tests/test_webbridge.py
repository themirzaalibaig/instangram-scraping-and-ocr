from app.webbridge.client import WebBridgeClient


def test_unwrap_value() -> None:
    res = {"ok": True, "data": {"type": "object", "value": {"posts_count": 5}}}
    assert WebBridgeClient.unwrap_value(res) == {"posts_count": 5}


def test_unwrap_value_list() -> None:
    res = {"ok": True, "data": {"type": "array", "value": [{"url": "x"}]}}
    assert WebBridgeClient.unwrap_value(res) == [{"url": "x"}]


def test_unwrap_path() -> None:
    res = {"ok": True, "data": {"format": "png", "path": "/tmp/shot.png"}}
    assert WebBridgeClient.unwrap_path(res) == "/tmp/shot.png"


def test_is_stale_tab_error_dict() -> None:
    data = {"ok": False, "error": {"code": "extension_error", "message": "No tab with given id 123."}}
    assert WebBridgeClient._is_stale_tab_error(data) is True


def test_is_stale_tab_error_string() -> None:
    data = {"ok": False, "error": "No tab with given id 456"}
    assert WebBridgeClient._is_stale_tab_error(data) is True


def test_is_stale_tab_error_false() -> None:
    data = {"ok": False, "error": {"code": "timeout", "message": "Page load timeout"}}
    assert WebBridgeClient._is_stale_tab_error(data) is False
