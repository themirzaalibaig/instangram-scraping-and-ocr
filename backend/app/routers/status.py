from fastapi import APIRouter

from app.services.queue import scrape_queue

router = APIRouter(prefix="/api/status", tags=["status"])


@router.get("")
def get_status() -> dict:
    return scrape_queue.status()
