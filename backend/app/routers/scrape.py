import asyncio

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.services.queue import scrape_queue
from app.utils.username import parse_username

router = APIRouter(prefix="/api/scrape", tags=["scrape"])


class ScrapeBody(BaseModel):
    username: str | None = None


@router.post("")
async def trigger_scrape(body: ScrapeBody | None = None) -> dict:
    if scrape_queue.is_running:
        raise HTTPException(status_code=409, detail="Another scrape job is currently in progress.")

    username = None
    if body and body.username:
        username = parse_username(body.username) or None

    asyncio.create_task(scrape_queue.enqueue(username))
    return {"success": True, "message": "Scrape task initiated in background."}


@router.post("/cancel")
async def cancel_scrape() -> dict:
    if not scrape_queue.request_cancel():
        raise HTTPException(status_code=409, detail="No scrape job is currently running.")
    return {"success": True, "message": "Scrape cancellation requested."}
