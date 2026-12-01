## Learned User Preferences

- Follow `DESIGN-framer.md` (Framer dark aesthetic) for UI polish, dialogs, and dashboard styling.
- Frontend must follow the Next.js Project Standard: App Router, co-located route modules, and rules in `frontend/.cursorrules`.
- Wait ~2 seconds before reel screenshots so intro frames are not captured (`REEL_SCREENSHOT_WAIT` in backend config).
- Use Context7 MCP for library and framework documentation during code generation.
- Use shadcn skills and `pnpm dlx shadcn` when adding or updating UI components.
- Do not edit attached plan files when implementing plans; use existing todos instead of recreating them.
- Use relevant Cursor skills (shadcn, Context7, Playwright, etc.) rather than improvising UI or library integrations.
- Do not write documentation unless the user explicitly requests it.
- Do not use Google Flow WebBridge automation; AI prompt and optional image generation use TanStack AI only.
- Only expose image generation when the selected model supports it (check capabilities before showing the action).

## Learned Workspace Facts

- Mirza Instagram Scraper: FastAPI backend in `backend/`, Next.js dashboard in `frontend/`.
- Scraping is driven by Kimi WebBridge at `http://127.0.0.1:10086`; the browser extension must be connected for live scrapes.
- Dev servers: backend on `:8000`, frontend on `:3000`.
- SQLite database at `backend/data/instagram_scraper.db`; screenshots served at `/screenshots/`.
- OCR is platform-split: `ocrmac` on macOS, `pytesseract` on Linux (conditional deps in `backend/pyproject.toml` for future VPS deploy).
- Blank reel screenshots occur when the WebBridge tab is not focused; scraper calls `focus_tab()` before capture and retries on blank detection.
- Frontend talks to backend via `NEXT_PUBLIC_API_URL` and live updates via `NEXT_PUBLIC_WS_URL` (`ws://localhost:8000/ws`).
- AI prompt/image generation uses TanStack AI in Next.js API routes (`/api/ai/prompt`, `/api/ai/image`, `/api/ai/models`, `/api/ai/mcp/test`); primary workflow is AI-generated prompts with optional image generation.
- AI settings (`ai_*` keys) persist in `backend/data/settings.json`: brand, system prompt, text/image providers & models, reference attachments, MCP servers JSON.
- AI outputs saved to `backend/data/ai_outputs/` and served at `/ai_outputs/`; jobs tracked in `ai_jobs` table.
- Brand reference assets (logo, character, pattern) upload via `/api/brand-assets`; stored in `backend/data/brand_assets/` and served at `/brand_assets/`.
