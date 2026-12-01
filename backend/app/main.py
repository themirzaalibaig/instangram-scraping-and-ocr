import asyncio

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import AI_OUTPUTS_DIR, BRAND_ASSETS_DIR, BRAND_OUTPUTS_DIR, CORS_ORIGINS, SCREENSHOTS_DIR, ensure_dirs
from app.db import init_db
from app.routers import ai, brand_assets, brand_content, jobs, logs, n8n, posts, profiles, scrape, seed, settings, status, webbridge
from app.services.brand_posts import seed_posts_if_empty
from app.services.brand_scheduler import brand_daily_scheduler
from app.services.queue import scrape_queue
from app.ws import ws_manager

ensure_dirs()
init_db()

app = FastAPI(title="Mirza Instagram Scraper", version="0.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/screenshots", StaticFiles(directory=str(SCREENSHOTS_DIR)), name="screenshots")
app.mount("/ai_outputs", StaticFiles(directory=str(AI_OUTPUTS_DIR)), name="ai_outputs")
app.mount("/brand_assets", StaticFiles(directory=str(BRAND_ASSETS_DIR)), name="brand_assets")
app.mount("/brand_outputs", StaticFiles(directory=str(BRAND_OUTPUTS_DIR)), name="brand_outputs")

app.include_router(profiles.router)
app.include_router(posts.router)
app.include_router(scrape.router)
app.include_router(status.router)
app.include_router(logs.router)
app.include_router(seed.router)
app.include_router(n8n.router)
app.include_router(settings.router)
app.include_router(webbridge.router)
app.include_router(jobs.router)
app.include_router(ai.router)
app.include_router(brand_assets.router)
app.include_router(brand_content.router)


@app.on_event("startup")
async def startup() -> None:
    loop = asyncio.get_running_loop()
    ws_manager.set_loop(loop)
    scrape_queue.set_emit(ws_manager.emit_sync)
    seed_posts_if_empty()
    asyncio.create_task(brand_daily_scheduler())


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "service": "mirza-instagram-scraper"}


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket) -> None:
    await ws_manager.connect(websocket)
    await ws_manager.broadcast("status", scrape_queue.status())
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
