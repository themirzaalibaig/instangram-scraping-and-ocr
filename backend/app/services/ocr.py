import logging
import sys

logger = logging.getLogger("mirza_scraper.ocr")


def run_ocr(image_path: str) -> tuple[str, float]:
    if sys.platform == "darwin":
        return _ocr_mac(image_path)
    return _ocr_tesseract(image_path)


def _ocr_mac(image_path: str) -> tuple[str, float]:
    try:
        from ocrmac import ocrmac

        annotations = ocrmac.OCR(image_path).recognize()
        lines: list[str] = []
        confidences: list[float] = []
        for item in annotations:
            if len(item) >= 2:
                lines.append(str(item[0]))
                if len(item) >= 3 and isinstance(item[2], (int, float)):
                    confidences.append(float(item[2]))
        text = "\n".join(lines).strip()
        avg_conf = sum(confidences) / len(confidences) if confidences else 0.0
        return text, avg_conf
    except Exception as exc:
        logger.error("ocrmac failed for %s: %s", image_path, exc)
        return "", 0.0


def _ocr_tesseract(image_path: str) -> tuple[str, float]:
    try:
        import pytesseract

        text = pytesseract.image_to_string(image_path).strip()
        return text, 0.0
    except Exception as exc:
        logger.error("tesseract failed for %s: %s", image_path, exc)
        return "", 0.0
