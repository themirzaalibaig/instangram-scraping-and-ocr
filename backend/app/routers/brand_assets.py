from pathlib import Path

from fastapi import APIRouter, File, HTTPException, UploadFile

from app.config import BRAND_ASSETS_DIR
from app.services.brand_assets import ALLOWED_KINDS, list_assets, set_asset_file

router = APIRouter(prefix="/api/brand-assets", tags=["brand-assets"])


@router.get("")
def get_brand_assets() -> dict:
    return list_assets()


@router.post("/{kind}")
async def upload_brand_asset(kind: str, file: UploadFile = File(...)) -> dict:
    if kind not in ALLOWED_KINDS:
        raise HTTPException(status_code=400, detail=f"kind must be one of: {sorted(ALLOWED_KINDS)}")

    if not file.filename:
        raise HTTPException(status_code=400, detail="Missing filename")

    suffix = Path(file.filename).suffix.lower()
    if suffix not in {".png", ".jpg", ".jpeg", ".webp", ".svg"}:
        raise HTTPException(status_code=400, detail="Only png, jpg, webp, svg allowed")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Empty file")

    BRAND_ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    dest_name = f"{kind}{suffix}"
    dest_path = BRAND_ASSETS_DIR / dest_name
    dest_path.write_bytes(content)

    manifest = set_asset_file(kind, dest_name)
    return {"success": True, "kind": kind, "filename": dest_name, "manifest": manifest}
