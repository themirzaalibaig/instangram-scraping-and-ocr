from app.utils.username import parse_username


def test_parse_username_from_url() -> None:
    assert parse_username("https://www.instagram.com/nullf.eelings/") == "nullf.eelings"
    assert parse_username("@coder_webx") == "coder_webx"
    assert parse_username("  CODER_WEBX  ") == "coder_webx"


def test_parse_username_empty() -> None:
    assert parse_username("") == ""
    assert parse_username("   ") == ""
