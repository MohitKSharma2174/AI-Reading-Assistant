<div align="center">

# AARC — Anything Anywhere Reading Companion

Distraction-free editorial reading for web articles and YouTube transcripts, powered by multi-model AI failover and native audio playback.

[![Next.js](https://img.shields.io/badge/Next.js-16.2-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.109-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

[Live Demo](https://ai-reading-assistant-rust.vercel.app) · [API Docs](https://ai-reading-assistant-tbt9.onrender.com/docs) · **[GitHub Wiki (Full Docs)](https://github.com/MohitKSharma2174/AI-Reading-Assistant/wiki)**

<!-- Add screenshot: docs/assets/aarc-preview.png -->

</div>

> [!NOTE]
> Looking for the architecture deep-dive, multi-model AI router details, complete 3-theme color token tables, or deployment & keep-alive setup? Visit the **[AARC GitHub Wiki](https://github.com/MohitKSharma2174/AI-Reading-Assistant/wiki)** (mirrored locally in [`docs/wiki/`](docs/wiki/Home.md)).

---

## Overview

AARC (Anything Anywhere Reading Companion) strips away ads, popups, and visual clutter from web articles and long-form YouTube videos into a calm, editorial reading workspace. It pairs customizable typography and theming with on-demand AI summaries, inline jargon definitions, a personal Vocabulary Vault, and browser-native word-tracking Read-Aloud audio.

---

## Major Highlights

- **Web & YouTube Ingestion:** Extracts clean prose from web URLs (`BeautifulSoup` + optional `ScraperAPI`) and spoken transcripts from YouTube videos (`youtube-transcript-api`), automatically calculating reading time and generating topic tags.
- **Multi-Model AI Failover Router:** Routes summarization, Q&A, tagging, and term explanations across Groq (`openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`), Mistral AI, and OpenRouter with provider-aware prompt trimming (~20k chars on Groq/OpenRouter) and graceful fallback.
- **Editorial 3-Theme Reader:** Supports **Light** ("Editorial Paper"), **Sepia** ("Warm Parchment"), and **Dark** ("Obsidian & Warm Amber") themes—defaulting new users to Light and locking the landing page (`/`) to Light without overwriting saved preferences.
- **Interactive Reading Assistant & Read-Aloud:** Features a collapsible Focus Mode AI sidebar triggered by a custom Round-Glasses companion, an inline Magic Tooltip (`<= 200` chars) backed by a Vocabulary Vault, and race-free Web Speech TTS (`0.75x`–`2x` speed, Pause/Resume, Stop, Restart, and word tracking).
- **Zero-Cost (₹0) Full-Stack Architecture:** Built on Next.js (Vercel), FastAPI + PostgreSQL/SQLite (Render), browser-native SpeechSynthesis, and a lightweight `/health` keep-alive endpoint.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js `16.2.11`, React `19.2.4`, TypeScript `5`, Tailwind CSS `4`, Framer Motion, Lucide React |
| **Backend** | FastAPI `0.109`, Uvicorn, SQLAlchemy `2.0`, Alembic, PyJWT, BeautifulSoup4, `youtube-transcript-api` |
| **AI Routing** | OpenAI-compatible HTTP router via Groq, Mistral AI, and OpenRouter (with built-in mock fallback) |
| **Hosting** | Vercel (Frontend) + Render (Backend & PostgreSQL) |

---

## Local Setup & Usage

### Prerequisites

- **Node.js** 18+ and npm
- **Python** 3.11 (`3.11.9` in `.python-version`)
- **PostgreSQL** 15+ (via Docker Compose or local install; SQLite is also supported for quick local runs)

### 1. Clone the Repository

```bash
git clone https://github.com/MohitKSharma2174/AI-Reading-Assistant.git
cd AI-Reading-Assistant
```

### 2. Configure & Start the Backend

```bash
cd backend
python -m venv .venv

# Windows (PowerShell)
.venv\Scripts\Activate.ps1
# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt
```

Start PostgreSQL (optional if using SQLite):

```bash
docker compose up -d
```

Create `backend/.env`:

```env
DATABASE_URL=postgresql://postgres:password@localhost:5432/ai_reader
SECRET_KEY=replace-with-a-secure-random-secret
GROQ_API_KEY=gsk_your_groq_api_key_here
# Optional additional failover / proxy keys:
# MISTRAL_API_KEY=
# OPENROUTER_API_KEY=
# SCRAPER_API_KEY=
# CORS_ORIGINS=http://localhost:3000
```

> If no AI provider key is set, AARC automatically runs in mock AI fallback mode so you can still test the full UI locally.

Apply migrations and start FastAPI:

```bash
alembic upgrade head
uvicorn main:app --reload --port 8000
```

### 3. Configure & Start the Frontend

In a new terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api/v1
BACKEND_URL=http://127.0.0.1:8000
```

Start Next.js:

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

### Quick Usage

1. Click **Start Reading** on `/` to create an account or sign in at `/login`.
2. Click **Ingest Link** in `/dashboard` and paste any web article URL or YouTube video link.
3. Open any item to read in Focus Mode—switch between **Light / Sepia / Dark** themes, adjust typography, or press **Play** on the sticky **Read Aloud** bar.
4. Highlight any unfamiliar term for an instant **Magic Tooltip** explanation (save to `/vocabulary`), or click the **Round-Glasses Reading Assistant** in the bottom-right corner to chat with the AI companion.

---

## Full Documentation (Wiki)

Detailed guides, architecture diagrams, and design specifications live in [`docs/wiki/`](docs/wiki/Home.md) and on the [GitHub Wiki](https://github.com/MohitKSharma2174/AI-Reading-Assistant/wiki):

- **[Home](docs/wiki/Home.md)** — Project overview, vision, and Wiki navigation ([GitHub Wiki](https://github.com/MohitKSharma2174/AI-Reading-Assistant/wiki)).
- **[Features & UX](docs/wiki/Features-and-UX.md)** — Library Feed, Focus Mode, Round-Glasses Reading Assistant, Magic Tooltip, Vocabulary Vault, Read-Aloud TTS, and `Ctrl+K` search ([GitHub Wiki](https://github.com/MohitKSharma2174/AI-Reading-Assistant/wiki/Features-and-UX)).
- **[Architecture & AI Router](docs/wiki/Architecture-and-AI-Router.md)** — System architecture, REST API endpoints, multi-provider Groq/Mistral/OpenRouter failover, prompt trimming, and DB lifecycle ([GitHub Wiki](https://github.com/MohitKSharma2174/AI-Reading-Assistant/wiki/Architecture-and-AI-Router)).
- **[Design System & Themes](docs/wiki/Design-System-and-Themes.md)** — Full Light, Sepia, and Dark hex token tables, Tailwind v4 setup, theme persistence, and landing-page Light lock ([GitHub Wiki](https://github.com/MohitKSharma2174/AI-Reading-Assistant/wiki/Design-System-and-Themes)).
- **[Deployment & Zero-Cost Ops](docs/wiki/Deployment-and-Zero-Cost-Ops.md)** — Vercel + Render deployment guide, environment variables, PWA Service Worker behavior, and 10-minute `/health` keep-alive setup ([GitHub Wiki](https://github.com/MohitKSharma2174/AI-Reading-Assistant/wiki/Deployment-and-Zero-Cost-Ops)).

---

## Author

**Mohit Kumar Sharma** · [GitHub](https://github.com/MohitKSharma2174) · [LinkedIn](https://www.linkedin.com/in/mohitksharma2174/)
