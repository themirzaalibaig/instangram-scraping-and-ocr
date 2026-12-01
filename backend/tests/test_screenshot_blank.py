from PIL import Image

from app.services.screenshot import is_mostly_blank


def test_blank_image_detected() -> None:
    img = Image.new("RGB", (400, 700), (0, 0, 0))
    assert is_mostly_blank(img) is True


def test_content_image_not_blank() -> None:
    img = Image.new("RGB", (400, 700), (120, 80, 200))
    assert is_mostly_blank(img) is False
