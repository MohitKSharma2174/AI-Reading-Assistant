# Deployment & Zero-Cost Ops

AARC is engineered to run in production at **₹0 / $0 monthly infrastructure cost** by decoupling the frontend (Vercel) from the API & database (Render), using free-tier LLM routing, browser-native TTS, and a lightweight keep-alive ping.

---

## Production Architecture Overview

| Component | Platform | Role |
| :--- | :--- | :--- |
| **Frontend + Proxy Routes** | **Vercel** (Free Hobby tier) | Hosts Next.js 16 App Router, PWA manifest, Service Worker (`sw.js`), and `/api/*` rewrites |
| **Backend API** | **Render** (Free Web Service) | Hosts FastAPI + Uvicorn (`uvicorn main:app --host 0.0.0.0 --port $PORT`) |
| **Database** | **Render PostgreSQL** (or local SQLite) | Managed PostgreSQL persistence with Alembic schema migrations |
| **AI Inference** | **Groq / Mistral / OpenRouter** | Free-tier API keys with multi-model failover in `llm_service.py` |
| **Read-Aloud Audio** | **Browser `SpeechSynthesis`** | Client-side zero-cost TTS with word tracking (zero cloud TTS bills) |

---

## 1. Backend Deployment (Render)

### Build & Start Commands

- **Build Command:**
  ```bash
  pip install -r requirements.txt
  ```
- **Pre-Deploy / Start Command:**
  ```bash
  alembic upgrade head && uvicorn main:app --host 0.0.0.0 --port $PORT
  ```

### Backend Environment Variables

| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `DATABASE_URL` | **Yes** | PostgreSQL connection string (`postgres://` is automatically normalized to `postgresql://` in `core/database.py`) |
| `SECRET_KEY` | **Yes** | Random secret string for signing JWT Bearer tokens |
| `ALGORITHM` | No (default `HS256`) | JWT signing algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No (default `1440`) | JWT expiration window in minutes |
| `GROQ_API_KEY` | Recommended | Enables Groq models (`openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`) |
| `MISTRAL_API_KEY` | Optional | Enables Mistral failover (`mistral-small-latest`, `mistral-large-latest`) |
| `OPENROUTER_API_KEY` | Optional | Enables OpenRouter fallback (`openrouter/free`) |
| `OPENROUTER_SITE_URL` | Optional | Referer header sent to OpenRouter (defaults to `https://ai-reading-assistant-rust.vercel.app`) |
| `SCRAPER_API_KEY` | Optional | Proxy key to bypass anti-bot `403` blocks during web article ingestion |
| `CORS_ORIGINS` / `ALLOWED_ORIGINS` / `FRONTEND_URL` | Optional | Comma-separated extra allowed origins (Vercel previews matching `^https://ai-reading-assistant.*\.vercel\.app$` are already permitted via `allow_origin_regex` in `backend/main.py`) |

---

## 2. Frontend Deployment (Vercel)

Set the root directory to `frontend/` and configure:

| Variable | Example | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | `https://your-backend.onrender.com/api/v1` | Canonical FastAPI base URL used by browser API requests |
| `BACKEND_URL` | `https://your-backend.onrender.com` | Server-side origin used by Next.js rewrites in `next.config.ts` and `/api/*` proxy routes |

### PWA & Service Worker Behavior (`frontend/public/sw.js`)

- Uses cache key `aarc-cache-v2` with Network-First handling for HTML navigations and Stale-While-Revalidate for same-origin static assets (`/icon.svg`, `/favicon.ico`).
- Explicitly **bypasses** all non-`GET` requests, `/api/*`, `/_next/*`, `/manifest.json`, `_rsc` payloads, and cross-origin backend requests so authentication headers and live API calls are never cached or intercepted.
- `layout.tsx` sets `crossOrigin="use-credentials"` on `/manifest.json` to avoid Vercel deployment protection / preview CORS conflicts.

---

## 3. Eliminating Render Free-Tier Cold Starts (`/health` Keep-Alive)

Render free-tier web services spin down after ~15 minutes of inactivity, causing 30–50 second cold starts on the first login or article load.

To prevent cold starts at zero cost:

1. Use any free external uptime monitor (e.g., **cron-job.org**, **UptimeRobot**, or **GitHub Actions** scheduled cron).
2. Configure a **10-minute** `GET` request to your backend health endpoint:
   ```text
   GET https://your-backend.onrender.com/health
   ```
3. Expected response:
   ```json
   {"status": "healthy"}
   ```
   The `/health` route in `backend/main.py` does not hit the database or LLM providers, keeping memory and CPU overhead negligible while keeping the Render instance warm.
