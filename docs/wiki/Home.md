# AARC — Anything Anywhere Reading Companion

Welcome to the official documentation for **AARC** (*Anything Anywhere Reading Companion*), a distraction-free editorial reading workspace for web articles and YouTube transcripts powered by multi-model AI failover and native browser audio.

---

## Project Vision

Modern reading online is fragmented across ad-heavy web pages, multi-hour YouTube videos, and scattered note apps. AARC unifies these sources into a single calm, ad-free editorial column:

- **Read Anywhere:** Convert messy HTML articles and spoken YouTube transcripts into clean, structured prose.
- **Comprehend Faster:** Highlight unfamiliar jargon for instant ELI5 explanations, ask grounded AI questions, and save key terms to a personal Vocabulary Vault.
- **Zero-Cost Sustainability:** Designed from the ground up to run on ₹0 / free-tier infrastructure using Groq/Mistral/OpenRouter failover, browser-native `SpeechSynthesis`, Vercel, and Render.

---

## Wiki Navigation

| Guide | What You'll Find |
| :--- | :--- |
| **[Features & UX](Features-and-UX.md)** | Library Feed, Focus Mode, collapsible Round-Glasses Reading Assistant, Magic Tooltip, Vocabulary Vault, Read-Aloud TTS, and `Ctrl+K` Command Palette |
| **[Architecture & AI Router](Architecture-and-AI-Router.md)** | System architecture, FastAPI & Next.js proxy endpoints, multi-provider AI failover tables, prompt trimming, and SQLite/PostgreSQL lifecycle |
| **[Design System & Themes](Design-System-and-Themes.md)** | Complete Light (*Editorial Paper*), Sepia (*Warm Parchment*), and Dark (*Obsidian & Warm Amber*) color token tables, Tailwind v4 rules, and landing-page Light lock |
| **[Deployment & Zero-Cost Ops](Deployment-and-Zero-Cost-Ops.md)** | Production deployment on Vercel & Render, required environment variables, PWA Service Worker rules, and 10-minute `/health` keep-alive setup |

---

## Quick Links

- **Live App:** [ai-reading-assistant-rust.vercel.app](https://ai-reading-assistant-rust.vercel.app)
- **Backend OpenAPI Docs:** [ai-reading-assistant-tbt9.onrender.com/docs](https://ai-reading-assistant-tbt9.onrender.com/docs)
- **Repository:** [MohitKSharma2174/AI-Reading-Assistant](https://github.com/MohitKSharma2174/AI-Reading-Assistant)
