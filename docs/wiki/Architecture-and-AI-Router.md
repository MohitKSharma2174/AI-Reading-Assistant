# Architecture & AI Router

AARC is a decoupled Next.js + FastAPI application backed by SQLAlchemy/Alembic and an OpenAI-compatible multi-provider AI failover router.

---

## System Architecture

```mermaid
flowchart LR
    Browser["Browser: Next.js 16 App Router + SW aarc-cache-v2"]
    Proxy["Next.js API Proxy & Rewrites (next.config.ts)"]
    Cors["FastAPI Outermost CORSMiddleware"]
    Auth["JWT Auth + Multi-Tenant Routers"]
    DB[("PostgreSQL / SQLite (SQLAlchemy + Alembic)")]
    Router["Multi-Provider AI Failover Router (llm_service.py)"]
    Extract["Web Extractor (BS4) + YouTube Transcript API"]

    Browser -->|"Static Assets + Navigations"| Browser
    Browser -->|"Same-Origin Fallback with Bearer JWT"| Proxy
    Browser -->|"Direct Preflight + API Calls"| Cors
    Proxy -->|"Forwarded Authorization Header"| Cors
    Cors --> Auth
    Auth -->|"Scoped by user_id"| DB
    Auth -->|"Provider-Trimmed Prompts"| Router
    Auth -->|"Web URL + Video ID"| Extract
```

---

## Multi-Provider AI Failover Router (`backend/services/llm_service.py`)

Rather than relying on a single LLM endpoint, `llm_service.py` implements an `httpx`-based OpenAI-compatible router across three providers with per-task ordered fallback chains, payload trimming, and graceful degradation.

### Configured Providers & Character Ceilings

| Provider | Endpoint | Env Key | `max_chars` Ceiling |
| :--- | :--- | :--- | :--- |
| **Groq** | `https://api.groq.com/openai/v1/chat/completions` | `GROQ_API_KEY` | `20,000` |
| **Mistral AI** | `https://api.mistral.ai/v1/chat/completions` | `MISTRAL_API_KEY` | `100,000` |
| **OpenRouter** | `https://openrouter.ai/api/v1/chat/completions` | `OPENROUTER_API_KEY` | `20,000` |

### Per-Task Routing Tables (`TASK_ROUTES`)

| Task | `max_tokens` | Ordered Candidate Chain (`provider` / `model`) |
| :--- | :--- | :--- |
| `explain_text` | `200` | 1. `groq` / `openai/gpt-oss-20b`<br>2. `groq` / `qwen/qwen3.8-27b`<br>3. `mistral` / `mistral-small-latest`<br>4. `openrouter` / `openrouter/free` |
| `generate_tags` | `80` | 1. `groq` / `openai/gpt-oss-20b`<br>2. `mistral` / `mistral-small-latest`<br>3. `groq` / `qwen/qwen3.8-27b`<br>4. `openrouter` / `openrouter/free` |
| `summarize_highlight` | `220` | 1. `groq` / `openai/gpt-oss-20b`<br>2. `mistral` / `mistral-small-latest`<br>3. `groq` / `openai/gpt-oss-120b`<br>4. `openrouter` / `openrouter/free` |
| `generate_summary` | `550` | 1. `mistral` / `mistral-small-latest`<br>2. `groq` / `openai/gpt-oss-120b`<br>3. `mistral` / `mistral-large-latest`<br>4. `groq` / `openai/gpt-oss-20b`<br>5. `openrouter` / `openrouter/free` |
| `ask_ai` | `650` | 1. `mistral` / `mistral-large-latest`<br>2. `groq` / `openai/gpt-oss-120b`<br>3. `mistral` / `mistral-small-latest`<br>4. `groq` / `openai/gpt-oss-20b`<br>5. `openrouter` / `openrouter/free` |

### Resilience & Safety Mechanisms

- **Provider-Aware Prompt Trimming (`_trim_for_provider`)**: Trims `user_prompt` to the active provider's `max_chars` limit (`20,000` for Groq/OpenRouter, `100,000` for Mistral) and snaps back to the nearest newline or space boundary within 250 characters. In `ask_ai`, the user question is placed *before* the passage so trimming never cuts off the question.
- **Automatic Failover (`_complete_with_failover`)**: Skips any provider whose env key is unset and fails over to the next candidate on `25s` timeouts (`REQUEST_TIMEOUT_SECONDS = 25.0`), transport errors, `429` / `404` / `413` / `5xx` / non-`200` status codes, invalid JSON, or empty content.
- **Reasoning Tag Stripping**: `_extract_chat_content` strips `<think>...</think>` reasoning blocks before returning clean prose.
- **Mock Fallback Mode (`IS_MOCK`)**: When none of `GROQ_API_KEY`, `MISTRAL_API_KEY`, or `OPENROUTER_API_KEY` are configured, deterministic mock responses allow full local UI testing with zero external API calls.

---

## Content Extraction & Background Processing

- **Web Articles (`backend/services/extractor.py`)**: Uses `BeautifulSoup` to extract clean article prose and strip boilerplate, with optional `SCRAPER_API_KEY` proxy support for anti-bot `403` targets.
- **YouTube Videos (`backend/api/routes/articles.py`)**: Extracts the 11-character video ID, fetches spoken captions via `youtube-transcript-api` (with cross-version compatibility shim), retrieves titles via oEmbed, groups transcript segments, and computes `reading_time`.
- **Background AI Task (`backend/services/ai_service.py`)**: After ingestion returns `201 Created`, `process_article_task(article_id)` runs in FastAPI `BackgroundTasks`:
  1. Opens a short-lived DB session to read `clean_content`, then closes it immediately.
  2. Executes `generate_summary` and `generate_tags` outside any database transaction.
  3. Opens a fresh DB session to persist `Summary` bullets and lowercase `Tag` associations, explicitly rolling back on errors and closing in `finally` to avoid SQLite locks.

---

## Database & Multi-Tenant Isolation

- **PostgreSQL & SQLite Support (`backend/core/database.py`)**:
  - Normalizes Render's `postgres://` prefix to `postgresql://` and enables `pool_pre_ping=True`.
  - When `DATABASE_URL` starts with `sqlite`, configures `check_same_thread=False`, `timeout=30.0`, `PRAGMA journal_mode=WAL`, `PRAGMA synchronous=NORMAL`, and `PRAGMA busy_timeout=30000`.
- **Migrations**: Managed via Alembic (`alembic upgrade head`), complemented by startup `Base.metadata.create_all` and `ensure_database_schema()` in `backend/main.py`.
- **Tenant Scoping**: Every article, highlight, vocabulary, and search query filters strictly by `user_id == current_user.id`.

---

## REST API Reference

Mounted under `/api/v1` (with `/api` and root aliases in `backend/main.py`):

| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | No | Health check (`{"status": "healthy"}`) |
| `POST` | `/api/v1/auth/signup` | No | Register a new user |
| `POST` | `/api/v1/auth/login` | No | Authenticate and issue JWT Bearer token |
| `GET` | `/api/v1/auth/me` | Yes | Return current authenticated user |
| `POST` | `/api/v1/articles/ingest` | Yes | Ingest Web URL or YouTube video + schedule summary/tags |
| `GET` | `/api/v1/articles/` | Yes | List user's articles (optional `?tag=` filter) |
| `GET` | `/api/v1/articles/{article_id}` | Yes | Get article content, summary, and tags |
| `DELETE` | `/api/v1/articles/{article_id}` | Yes | Delete user-owned article |
| `POST` | `/api/v1/articles/{article_id}/ask` | Yes | Grounded Q&A on article or highlighted passage |
| `POST` | `/api/v1/articles/{article_id}/summarize_passage` | Yes | Summarize highlighted passage (1–2 sentences) |
| `GET` | `/api/v1/articles/{article_id}/highlights` | Yes | List highlights for an article |
| `POST` | `/api/v1/articles/{article_id}/highlights` | Yes | Create color-coded highlight + optional note |
| `DELETE` | `/api/v1/highlights/{highlight_id}` | Yes | Delete user-owned highlight |
| `POST` | `/api/v1/explain-text` | Yes | Define term (`<= 3` words) or ELI5 (`> 3` words) |
| `GET` | `/api/v1/vocabulary` | Yes | List saved vocabulary items |
| `POST` | `/api/v1/vocabulary` | Yes | Save word & definition to Vocabulary Vault |
| `DELETE` | `/api/v1/vocabulary/{vocab_id}` | Yes | Delete saved vocabulary item |
| `GET` | `/api/search` | Yes | Full-text search across titles, content, and summaries |
