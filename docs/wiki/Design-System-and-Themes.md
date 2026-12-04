# Design System & Themes

AARC implements a unified 3-theme editorial color system in [`frontend/src/app/globals.css`](https://github.com/MohitKSharma2174/AI-Reading-Assistant/blob/main/frontend/src/app/globals.css) mapped onto Tailwind CSS v4 `@theme` semantic variables.

---

## Editorial Theme Palettes

### 1. Light — *"Editorial Paper"* (`html.light`)

Crisp, warm-white paper background paired with terracotta ink accents for daytime reading and the public landing page.

| Token | Value | Role |
| :--- | :--- | :--- |
| `--background` | `#FAF9F5` | Primary page canvas |
| `--foreground` | `#1C1917` | Primary headings & body ink |
| `--sidebar` | `#F3F1EC` | Left/right navigation & panel rails |
| `--surface` | `#FFFFFF` | Cards, tooltips, audio pill, floating assistant button |
| `--input-bg` | `#EAE7DF` | Search bars & form inputs |
| `--border` | `#E2DFD7` | Subtle hairlines & dividers |
| `--accent` | `#B85430` | Primary brand terracotta accent |
| `--accent-hover` | `#9E4424` | Accent hover state |
| `--accent-foreground` | `#FFFFFF` | Text/icons on accent buttons |
| `--text-body` | `#524E4A` | Secondary prose & descriptions |
| `--text-muted` | `#7D7770` | Metadata & timestamps |
| `--nav-active-bg` | `#F2E4DC` | Active navigation pill background |
| `--nav-active-text` | `#B85430` | Active navigation label & icon |
| `--tag-bg` / `--tag-border` | `#EAE7DF` / `#E2DFD7` | Topic tag chips |
| `--badge-video-bg` / `--badge-video-text` | `#F7E3DA` / `#B85430` | Video badge styling |
| `--badge-article-bg` / `--badge-article-text` | `#EAECE8` / `#4A554E` | Article badge styling |
| `--danger-text` / `--success-text` / `--warning-text` | `#B91C1C` / `#15803D` / `#B45309` | Semantic feedback states |

### 2. Sepia — *"Warm Parchment"* (`html.sepia`)

Low-glare parchment tones designed for extended long-form reading sessions.

| Token | Value | Role |
| :--- | :--- | :--- |
| `--background` | `#F6EFE0` | Primary parchment canvas |
| `--foreground` | `#241A12` | Espresso primary ink |
| `--sidebar` | `#EFE5D1` | Sidebars & docked controls |
| `--surface` | `#F3EBDC` | Cards, tooltips, floating controls |
| `--input-bg` | `#E4D7BE` | Inputs & controls |
| `--border` | `#D8CBB3` | Warm parchment dividers |
| `--accent` | `#A65A38` | Burnished sienna accent |
| `--accent-hover` | `#8F4A2C` | Accent hover state |
| `--accent-foreground` | `#F7F1E4` | Text/icons on accent buttons |
| `--text-body` | `#4A3D31` | Secondary prose |
| `--text-muted` | `#7A6B5A` | Metadata & labels |
| `--nav-active-bg` | `#E2CBB0` | Active navigation highlight |
| `--nav-active-text` | `#A65A38` | Active navigation text |
| `--tag-bg` / `--tag-border` | `#E9DEC8` / `#D8CBB3` | Topic tag chips |
| `--badge-video-bg` / `--badge-video-text` | `#EBD0BC` / `#9A4B2A` | Video badge styling |
| `--badge-article-bg` / `--badge-article-text` | `#DFD7C8` / `#5C5347` | Article badge styling |
| `--danger-text` / `--success-text` / `--warning-text` | `#991B1B` / `#166534` / `#92400E` | Semantic feedback states |

> **Tailwind v4 Sepia Filter Guard:** `globals.css` includes `@source not inline("sepia");` and sets `filter: none; --tw-sepia: initial;` inside `html.sepia` so Tailwind CSS v4's `.sepia` filter utility never accidentally washes out `html.sepia` colors.

### 3. Dark — *"Obsidian & Warm Amber"* (`html.dark`)

Warm charcoal surfaces paired with muted amber accents for low-light reading without harsh blue-white glare.

| Token | Value | Role |
| :--- | :--- | :--- |
| `--background` | `#141312` | Primary dark canvas |
| `--foreground` | `#EDE8DF` | Warm bone primary text |
| `--sidebar` | `#1B1917` | Sidebar & panel background |
| `--surface` | `#211F1C` | Cards, modals, floating controls |
| `--input-bg` | `#211F1C` | Search & chat inputs |
| `--border` | `#2C2925` | Subtle dark borders |
| `--accent` | `#DC8D54` | Warm amber accent |
| `--accent-hover` | `#E69F6B` | Amber hover highlight |
| `--accent-foreground` | `#141312` | Dark ink on amber buttons |
| `--text-body` | `#A8A095` | Secondary prose |
| `--text-muted` | `#7D756B` | Metadata & muted captions |
| `--nav-active-bg` | `#2B2119` | Active navigation tint |
| `--nav-active-text` | `#E69F6B` | Active navigation text |
| `--tag-bg` / `--tag-border` | `#262320` / `#332F2B` | Topic tag chips |
| `--badge-video-bg` / `--badge-video-text` | `#30201A` / `#E08660` | Video badge styling |
| `--badge-article-bg` / `--badge-article-text` | `#232622` / `#9BB09E` | Article badge styling |
| `--danger-text` / `--success-text` / `--warning-text` | `#F87171` / `#34D399` / `#FBBF24` | Semantic feedback states |

---

## Theme Scoping & Persistence Rules

Implemented across [`ThemeContext.tsx`](https://github.com/MohitKSharma2174/AI-Reading-Assistant/blob/main/frontend/src/lib/ThemeContext.tsx) and [`layout.tsx`](https://github.com/MohitKSharma2174/AI-Reading-Assistant/blob/main/frontend/src/app/layout.tsx):

1. **First-Time Default (`light`)**: When `localStorage.getItem('ai_reader_theme')` is empty or unrecognized, AARC defaults strictly to `light` (*Editorial Paper*) rather than system dark mode.
2. **Pre-Hydration Boot Script**: `layout.tsx` sets `class="... light"` on `<html>` and runs a small inline `<head>` script before first paint so returning users get their saved theme immediately with zero dark-mode flash.
3. **Landing Page Light Lock (`/`)**: Whenever the active route is `/`, `ThemeProvider` forces `effectiveTheme = 'light'` on `document.documentElement` **without** overwriting `localStorage`. Navigating from `/` into `/dashboard`, `/article/[id]`, `/vocabulary`, or `/login` immediately restores the user's saved `light`, `sepia`, or `dark` preference.

---

## Typography & Assistant Micro-Animations

- **Typefaces**: `Geist` (`--font-geist-sans`) and `Geist Mono` (`--font-geist-mono`) loaded via `next/font/google`, paired with editorial serif classes for long-form reading.
- **Reading Assistant Component (`ReadingAssistantCharacter.tsx`)**: Styled strictly with semantic CSS variables (`bg-surface`, `border-border`, `text-foreground`, `text-accent`) and lightweight CSS keyframes (`assistantBlink`, `assistantHoverBlink`, `assistant-pupils-gaze`) so it adapts seamlessly across Light, Sepia, and Dark modes.
