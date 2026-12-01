from fastapi import APIRouter, Query

from app.db import db_session, row_to_dict
from app.services.webbridge_status import get_webbridge_status

router = APIRouter(prefix="/api/webbridge", tags=["webbridge"])


@router.get("/status")
def webbridge_status() -> dict:
    return get_webbridge_status()
