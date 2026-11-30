"""
LLM Service Module
Unified OpenAI-compatible multi-provider AI router (Groq, Mistral AI, OpenRouter)
with per-task model routing, provider-aware payload trimming, and automatic failover.
"""

import logging
import os
import re
from typing import Dict, List, Optional, Tuple
from dotenv import load_dotenv
import httpx

load_dotenv()

logger = logging.getLogger(__name__)

# Standard fallback message for 429 and token/context limit errors
TOKEN_LIMIT_FALLBACK = (
    "The selected text is too long for the current AI token limit. Please select a smaller section."
)

# OpenAI-compatible provider configurations
PROVIDERS: Dict[str, Dict[str, object]] = {
    "groq": {
        "url": "https://api.groq.com/openai/v1/chat/completions",
        "env_key": "GROQ_API_KEY",
        "max_chars": 20_000,
    },
    "mistral": {
        "url": "https://api.mistral.ai/v1/chat/completions",
        "env_key": "MISTRAL_API_KEY",
        "max_chars": 100_000,
    },
    "openrouter": {
        "url": "https://openrouter.ai/api/v1/chat/completions",
        "env_key": "OPENROUTER_API_KEY",
        "max_chars": 20_000,
    },
}

# Per-task ordered failover routing tables: (provider, model)
TASK_ROUTES: Dict[str, List[Tuple[str, str]]] = {
    "explain_text": [
        ("groq", "openai/gpt-oss-20b"),
        ("groq", "qwen/qwen3.8-27b"),
        ("mistral", "mistral-small-latest"),
        ("openrouter", "openrouter/free"),
    ],
    "generate_tags": [
        ("groq", "openai/gpt-oss-20b"),
        ("mistral", "mistral-small-latest"),
        ("groq", "qwen/qwen3.8-27b"),
        ("openrouter", "openrouter/free"),
    ],
    "summarize_highlight": [
        ("groq", "openai/gpt-oss-20b"),
        ("mistral", "mistral-small-latest"),
        ("groq", "openai/gpt-oss-120b"),
        ("openrouter", "openrouter/free"),
    ],
    "generate_summary": [
        ("mistral", "mistral-small-latest"),
        ("groq", "openai/gpt-oss-120b"),
        ("mistral", "mistral-large-latest"),
        ("groq", "openai/gpt-oss-20b"),
        ("openrouter", "openrouter/free"),
    ],
    "ask_ai": [
        ("mistral", "mistral-large-latest"),
        ("groq", "openai/gpt-oss-120b"),
        ("mistral", "mistral-small-latest"),
        ("groq", "openai/gpt-oss-20b"),
        ("openrouter", "openrouter/free"),
    ],
}

TASK_MAX_TOKENS: Dict[str, int] = {
    "explain_text": 200,
    "generate_tags": 80,
    "summarize_highlight": 220,
    "generate_summary": 550,
    "ask_ai": 650,
}

REQUEST_TIMEOUT_SECONDS = 25.0


def _get_provider_key(provider: str) -> str:
    cfg = PROVIDERS.get(provider)
    if not cfg:
        return ""
    env_key = str(cfg["env_key"])
    return (os.getenv(env_key) or "").strip()


def _has_any_provider_key() -> bool:
    return any(bool(_get_provider_key(p)) for p in PROVIDERS)


# Backward-compatible module attributes
llm = None
IS_MOCK = not _has_any_provider_key()
if IS_MOCK:
    logger.info("LLM Service initialized: No provider API keys configured; Mock Fallback active.")
else:
    active_providers = [p for p in PROVIDERS if _get_provider_key(p)]
    logger.info("LLM Service initialized: Multi-provider AI router active (%s).", ", ".join(active_providers))


def is_token_or_rate_limit_error(e: Exception) -> bool:
    """Detect if an exception is a 429 rate limit or token limit/context length error."""
    status_code = getattr(e, "status_code", None) or getattr(getattr(e, "response", None), "status_code", None)
    if status_code in (429, 413):
        return True

    msg = str(e).lower()
    return any(k in msg for k in [
        "429",
        "rate limit",
        "rate_limit",
        "tpm",
        "rpm",
        "token limit",
        "token_limit",
        "tokens",
        "context length",
        "context_length",
        "too long",
        "maximum context",
        "resource_exhausted",
        "tokens per minute",
        "request too large",
        "quota exceeded",
    ])


def _trim_for_provider(user_prompt: str, provider: str) -> str:
    """Trim user_prompt to provider's safe character ceiling."""
    cfg = PROVIDERS.get(provider, {})
    max_chars = int(cfg.get("max_chars", 20_000))
    if len(user_prompt) <= max_chars:
        return user_prompt

    trimmed = user_prompt[:max_chars]
    # Snap back cleanly to a word/line boundary when near the limit
    boundary = max(trimmed.rfind("\n"), trimmed.rfind(" "))
    if boundary > max_chars - 250:
        trimmed = trimmed[:boundary]
    return trimmed.rstrip()


def _extract_chat_content(data: object) -> str:
    """Extract clean assistant message text from an OpenAI-compatible chat completion JSON payload."""
    if not isinstance(data, dict):
        return ""
    choices = data.get("choices")
    if not isinstance(choices, list) or not choices:
        return ""
    first = choices[0]
    if not isinstance(first, dict):
        return ""
    message = first.get("message")
    if not isinstance(message, dict):
        return ""
    content = message.get("content")
    if not isinstance(content, str):
        return ""

    cleaned = re.sub(r"<think>[\s\S]*?</think>", "", content, flags=re.IGNORECASE).strip()
    return cleaned


def _complete_with_failover(
    task: str,
    system_prompt: str,
    user_prompt: str,
    max_tokens: int,
) -> Optional[str]:
    """
    Execute an OpenAI-compatible chat completion across TASK_ROUTES[task] with
    per-provider payload trimming, key presence checks, and automatic failover.
    Returns None if no provider keys are configured or every candidate fails.
    """
    routes = TASK_ROUTES.get(task, [])
    if not routes:
        logger.warning("No TASK_ROUTES defined for task '%s'.", task)
        return None

    with httpx.Client(timeout=REQUEST_TIMEOUT_SECONDS) as client:
        for provider, model in routes:
            api_key = _get_provider_key(provider)
            if not api_key:
                continue

            cfg = PROVIDERS[provider]
            endpoint = str(cfg["url"])
            trimmed_user_prompt = _trim_for_provider(user_prompt, provider)

            headers: Dict[str, str] = {
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            }
            if provider == "openrouter":
                headers["HTTP-Referer"] = os.getenv(
                    "OPENROUTER_SITE_URL",
                    "https://ai-reading-assistant-rust.vercel.app",
                )
                headers["X-Title"] = "AARC"

            payload = {
                "model": model,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": trimmed_user_prompt},
                ],
                "max_tokens": max_tokens,
                "temperature": 0.2,
            }

            try:
                response = client.post(endpoint, headers=headers, json=payload)
            except httpx.TimeoutException as exc:
                logger.warning(
                    "AI failover [%s] provider=%s model=%s timed out after %.0fs: %s",
                    task, provider, model, REQUEST_TIMEOUT_SECONDS, exc,
                )
                continue
            except httpx.HTTPError as exc:
                logger.warning(
                    "AI failover [%s] provider=%s model=%s HTTP transport error: %s",
                    task, provider, model, exc,
                )
                continue
            except Exception as exc:
                logger.warning(
                    "AI failover [%s] provider=%s model=%s unexpected error: %s",
                    task, provider, model, exc,
                )
                continue

            if response.status_code in (429, 404, 413) or response.status_code >= 500 or response.status_code != 200:
                logger.warning(
                    "AI failover [%s] provider=%s model=%s status=%s body=%s",
                    task, provider, model, response.status_code, response.text[:200],
                )
                continue

            try:
                data = response.json()
            except ValueError as exc:
                logger.warning(
                    "AI failover [%s] provider=%s model=%s invalid JSON response: %s",
                    task, provider, model, exc,
                )
                continue

            content = _extract_chat_content(data)
            if not content:
                logger.warning(
                    "AI failover [%s] provider=%s model=%s status=%s returned empty content",
                    task, provider, model, response.status_code,
                )
                continue

            return content

    return None


def ask_ai(question: str, context: Optional[str] = None, article_content: str = "") -> str:
    """Answer a user question about an article or passage using multi-provider routing and failover."""
    if not _has_any_provider_key():
        return (
            f"[Mock AI] Your question: '{question}'.\n\n"
            "In mock mode no AI provider API key is configured. "
            "Set GROQ_API_KEY, MISTRAL_API_KEY, or OPENROUTER_API_KEY in backend/.env to enable live AI answers."
        )

    raw_passage = context.strip() if context and context.strip() else (article_content or "").strip()
    safe_question = (question or "").strip()[:1000]

    system_prompt = (
        "You are AARC (Anything Anywhere Reading Companion), a knowledgeable reading assistant. "
        "Provide a clear, concise, and insightful answer (2-4 sentences) based on the provided passage. "
        "Explain the key concept in the passage that answers the question. "
        "Do not repeat the question. Respond in plain prose."
    )
    # Place question first so provider-level passage trimming never truncates the question
    user_prompt = f"User Question: {safe_question}\n\nPassage:\n{raw_passage}"

    result = _complete_with_failover(
        task="ask_ai",
        system_prompt=system_prompt,
        user_prompt=user_prompt,
        max_tokens=TASK_MAX_TOKENS["ask_ai"],
    )
    if result:
        return result
    return "Unable to answer right now due to an AI service error. Please try again shortly."


def summarize_highlight(context: str = "", highlighted_text: str = "") -> str:
    """
    Summarize a highlighted text passage with multi-provider routing and graceful fallback.
    Accepts text via either `highlighted_text` or `context`.
    """
    raw_text = (highlighted_text or context or "").strip()

    if not _has_any_provider_key():
        snippet = raw_text[:80] + ("..." if len(raw_text) > 80 else "")
        return f"[Mock Summary] This passage highlights key arguments regarding: '{snippet}'."

    system_prompt = (
        "You are AARC (Anything Anywhere Reading Companion), an expert reading assistant. "
        "Summarize the highlighted text passage in exactly 1 to 2 clear, concise sentences. "
        "Focus on the core argument or key takeaway. Output ONLY the summary text in plain prose "
        "without bullet points or extra headers."
    )
    user_prompt = f"Passage:\n{raw_text}"

    result = _complete_with_failover(
        task="summarize_highlight",
        system_prompt=system_prompt,
        user_prompt=user_prompt,
        max_tokens=TASK_MAX_TOKENS["summarize_highlight"],
    )
    if result:
        return result
    return "Unable to summarize this passage right now due to an AI service error. Please try again shortly."


def summarize_passage(context: str) -> str:
    """Wrapper alias for summarize_highlight."""
    return summarize_highlight(context=context)


def generate_summary(text: str) -> List[str]:
    """Generate 3-5 concise bullet points summarizing text via multi-provider routing and failover."""
    safe_text = (text or "").strip()

    if not _has_any_provider_key():
        sentences = [s.strip() for s in re.split(r'[.!?]\s+', safe_text[:40000]) if len(s.strip()) > 20]
        if len(sentences) >= 3:
            return sentences[:4]
        return [
            "This is a mock summary bullet point representing the article content.",
            "Ingested data parsed successfully through the extraction service layer.",
            "Active API keys (GROQ_API_KEY / MISTRAL_API_KEY) will unlock live AI generation.",
        ]

    system_prompt = (
        "You are an expert summarizer. Analyze the provided text and output a concise summary of "
        "exactly 3 to 5 bullet points. Do NOT use markdown list markers like * or - or numbers. "
        "Output each bullet point as a clean sentence on its own line."
    )
    user_prompt = f"Text:\n{safe_text}"

    raw_output = _complete_with_failover(
        task="generate_summary",
        system_prompt=system_prompt,
        user_prompt=user_prompt,
        max_tokens=TASK_MAX_TOKENS["generate_summary"],
    )
    if not raw_output:
        return ["Summary currently unavailable due to an AI processing error."]

    bullets: List[str] = []
    for line in raw_output.strip().splitlines():
        line = line.strip()
        if not line:
            continue
        cleaned = re.sub(r'^[•\-\*\d\.\s]+', '', line).strip()
        cleaned = re.sub(r'^\*\*(.*?)\*\*$', r'\1', cleaned).strip()
        if cleaned and not cleaned.lower().startswith("summary:"):
            bullets.append(cleaned)

    if not bullets:
        return ["No summary bullets could be parsed from LLM output."]
    return bullets[:5]


def generate_tags(text: str) -> List[str]:
    """Generate up to 3 relevant topic tags via multi-provider routing and failover."""
    safe_text = (text or "").strip()

    if not _has_any_provider_key():
        text_lower = safe_text[:40000].lower()
        candidates: List[str] = []
        keywords = {
            "artificial intelligence": "ai",
            "machine learning": "machine learning",
            "programming": "programming",
            "software": "software",
            "google": "tech",
            "apple": "tech",
            "microsoft": "tech",
            "science": "science",
            "space": "space",
            "music": "music",
            "rock": "music",
            "song": "music",
            "lyrics": "music",
            "finance": "finance",
            "business": "business",
            "economy": "economy",
        }
        for kw, tag in keywords.items():
            if kw in text_lower and tag not in candidates:
                candidates.append(tag)

        for default in ["technology", "information", "general"]:
            if len(candidates) >= 3:
                break
            if default not in candidates:
                candidates.append(default)
        return candidates[:3]

    system_prompt = (
        "You are an expert classifier. Analyze the provided text and return exactly 3 relevant topic tags. "
        "Output ONLY the 3 tags separated by commas, on a single line. Do not include markdown, quotes, or numbers."
    )
    user_prompt = f"Text:\n{safe_text}"

    raw_output = _complete_with_failover(
        task="generate_tags",
        system_prompt=system_prompt,
        user_prompt=user_prompt,
        max_tokens=TASK_MAX_TOKENS["generate_tags"],
    )
    if not raw_output:
        return ["general", "reading", "aarc"]

    cleaned_line = re.sub(r'^\*?\*?tags:?\*?\*?', '', raw_output.strip().splitlines()[0], flags=re.IGNORECASE)
    tags = [t.strip().strip("*`\"'").lower() for t in cleaned_line.split(",") if t.strip().strip("*`\"'")]
    if not tags:
        return ["general", "reading", "aarc"]
    return tags[:3]


def process_article_task(article_id: int):
    """Wrapper delegate to services.ai_service.process_article_task."""
    from services.ai_service import process_article_task as _process_article_task
    return _process_article_task(article_id)


def explain_text(selected_text: str) -> str:
    """
    Explain or define selected text with word-count context awareness and multi-provider failover.
    - Word count <= 3: Define specific term in 1-2 short sentences based on general context.
    - Word count > 3: Rewrite and explain in plain English (Explain Like I'm 5), max 2 sentences.
    """
    raw_text = (selected_text or "").strip()
    if not raw_text:
        return "No text selected."

    safe_text = raw_text[:2000]
    word_count = len(safe_text.split())

    if word_count <= 3:
        system_prompt = (
            "You are a reading assistant. Define this specific term in 1-2 short sentences "
            "based on general context. Be extremely concise."
        )
    else:
        system_prompt = (
            "You are a reading assistant. Rewrite and explain this sentence in plain, "
            "simple English (Explain Like I'm 5). Keep it to 2 sentences maximum."
        )

    if not _has_any_provider_key():
        if word_count <= 3:
            return f"[Definition] '{safe_text}': A key term or concept referenced in the text."
        return f"[ELI5] In simple terms: '{safe_text[:60]}...' explained simply."

    result = _complete_with_failover(
        task="explain_text",
        system_prompt=system_prompt,
        user_prompt=safe_text,
        max_tokens=TASK_MAX_TOKENS["explain_text"],
    )
    if result:
        return result
    return "Unable to explain this selection right now. Please try again."
