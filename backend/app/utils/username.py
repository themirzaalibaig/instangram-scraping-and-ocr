import re


def parse_username(value: str) -> str:
    raw = value.strip().lower()
    if not raw:
        return ""

    if "instagram.com/" in raw:
        parts = raw.split("instagram.com/")
        if len(parts) > 1:
            segment = parts[1].split("/")[0].split("?")[0].strip().lower()
            return re.sub(r"^@", "", segment)

    return re.sub(r"^@", "", raw)
