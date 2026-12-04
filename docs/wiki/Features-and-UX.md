# Features & UX

AARC is structured around distraction-free reading, rapid comprehension, and clean separation between public marketing pages and authenticated workspace views.

---

## 1. Auth Routing & Workspace Isolation

- **Landing Page (`/`)**: Locked to the Light (*Editorial Paper*) theme and showcases an animated multi-device preview (`HeroAnimator`). Clicking **Start Reading** (or footer links like **Open Dashboard** / **Vocabulary**) checks `AuthContext.verifySession()` against `/api/v1/auth/me`:
  - Unauthenticated or stale/expired-token users are routed directly to `/login` without flashing `/dashboard`.
  - Users with a verified active session route straight to `/dashboard`.
- **Authentication (`/login`)**: Supports **Sign In** and **Create Account** modes with password visibility toggle and immediate redirect to `/dashboard` on success.
- **Logo Navigation**: Clicking the **AARC** brand logo navigates to `/dashboard` inside authenticated routes (`/dashboard`, `/article/[id]`, `/vocabulary`) and to `/` only on public pages (`/` and `/login`).

---

## 2. Library Feed (`/dashboard`)

- **Smart Folder Tabs**: Filter your reading queue across **All**, **Articles**, and **Videos** (`media_type`).
- **URL Ingestion (`UrlInputBar`)**: Paste any web article URL or YouTube link (`youtube.com` / `youtu.be`). Duplicate URLs for the same user are gracefully flagged (`already_existed`) rather than duplicated.
- **Tag Explorer & Library Analytics**: Right-hand sidebar displays total ingested items, cumulative reading load (`reading_time`), and clickable lowercase topic tags generated asynchronously after ingestion.

---

## 3. Focus Mode Reader (`/article/[id]`)

- **Collapsible Left Navigation Rail**: Expands (`w-64`) for library links, `Ctrl+K` search, theme switching, and **Adjust Display** (`TypographyToolbar`), or collapses (`w-16`) for maximum reading room.
- **Typography Controls (`TypographyToolbar`)**: Persisted in `localStorage` (`aarc_reader_typography_v3`) across sessions:
  - **Font Size**: 5 incremental steps (`Small`, `Medium`, `Large` default, `X-Large`, `2X-Large`).
  - **Line Spacing**: `compact` (`leading-normal`), `comfort` (`leading-relaxed`), `loose` (`leading-loose`).
  - **Character Spacing**: `default` (`tracking-normal`), `wide` (`tracking-wide`).
  - **Typeface**: `Sans` (`Geist Sans`) or `Serif` editorial reading mode.

---

## 4. Collapsible Round-Glasses Reading Assistant

- **Collapsed by Default**: Every time `/article/[id]` opens, the right-side AI Assistant panel starts collapsed (`isRightExpanded = false`), giving the article canvas full width.
- **Custom Floating Trigger (`ReadingAssistantCharacter`)**:
  - A minimalist `58px` circular button anchored at the bottom-right using AARC theme tokens (`bg-surface`, `border-border`).
  - Features crisp line-art round reading glasses (`ReadingGlassesIcon`) whose pupils glance slightly left toward the article at rest with a periodic `5.5s` blink, then smoothly center with a friendly blink and `--accent` frame shift on hover alongside the `"Ask Reading Assistant"` tooltip.
- **Unified Panel Header**: Opening the panel reveals `AARC Assistant` using the same `ReadingGlassesIcon` (`animated={false}`) in the header, paired with a dedicated `PanelRightClose` collapse button.
- **Grounded AI Chat & Persistent Highlights**:
  - Ask questions grounded in the full article or a currently selected passage (`Passage Active`).
  - Summarize highlighted passages directly into editable notes and save color-coded highlights (`yellow`, `pink`, `green`, `blue`) with hover annotation popovers.

---

## 5. Magic Tooltip & Vocabulary Vault (`/vocabulary`)

- **Inline Magic Tooltip**: Selecting any text `<= 200` characters inside an article triggers `POST /api/v1/explain-text` above the selection:
  - `<= 3` words: returns a crisp 1–2 sentence definition.
  - `> 3` words: returns a plain-English ELI5 explanation (up to 2 sentences).
  - Selections over `200` characters are rejected client-side without hitting the backend.
- **Vocabulary Vault (`/vocabulary`)**: Clicking the Bookmark icon inside the tooltip saves the word/phrase and definition to `/api/v1/vocabulary`. The vault provides instant search across words and definitions, vocabulary statistics, and one-click deletion.

---

## 6. Read-Aloud Text-to-Speech (`AudioPlayer`)

- **Zero-Cost Native TTS**: Uses the browser's `window.speechSynthesis` API with live karaoke word highlighting and `scrollIntoView` auto-scrolling.
- **Playback Controls**:
  - **Play / Pause / Resume**: Seamlessly pauses and resumes from the current word index.
  - **Stop (`Square`)**: Immediately cancels speech synthesis, clears highlights, and resets playback state.
  - **Restart (`RotateCcw`)**: Uses a monotonically incrementing `utteranceIdRef` guard so asynchronous `onend` / `onerror` (`'interrupted'` / `'canceled'`) events from the cancelled utterance are ignored and never hide the **Pause** or **Stop** buttons.
  - **Dynamic Speed (`0.75x` – `2x`)**: Switches playback rate seamlessly from the current word position.
  - **Unmount Cleanup**: Cancels active speech synthesis when leaving an article so audio never leaks across routes.

---

## 7. Global Command Palette (`Ctrl+K` / `Cmd+K`)

Press `Ctrl+K` (Windows/Linux) or `Cmd+K` (macOS) from anywhere in the workspace—or click **Search...** in the sidebar—to run debounced (`300ms`) full-text search across your ingested article titles, clean content, and AI summary bullet points.
