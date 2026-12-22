# AFMLyrics

A worship lyrics projection console inspired by ScriptureCast, designed for churches singing in **Telugu, English, Bilingual, and Hindi**.

## Features

- **Two dedicated routes**
  - `/admin` — 3-column dark-mode broadcast operator console (Library/Lyrics, Live 16:9 Preview, Display Settings).
  - `/display` — Ultra-clean projection canvas showing **only the lyrics text** at rest, with direct on-screen interaction when hovering:
    - Drag anywhere on the text to move it freely across the screen.
    - Pull **corners** to minimize/maximize font size in real time.
    - Pull **left/right edge handles** to resize width horizontally and wrap into 1 line, 2 lines, 3 lines, etc.
    - Hover-only mini toolbar (`−`/`+`, `Auto` / `1L` / `2L` / `3L`, Align, Reset, Lock).
    - Scroll wheel adjusts font size; `Shift + Scroll` adjusts horizontal width.
    - Press `L` anytime to lock/unlock display interaction during live service.
- **Smart Lyrics Formatting**
  - Paste an entire song with headers like `Pallavi`, `Charanam 1`, `Verse 1`, `Chorus`, `Bridge`, `పల్లవి`, or `చరణం 1`.
  - Switch between **Section** (grouped by verse/charanam), **1 Line**, **2 Lines**, or **Custom N Lines** per slide with one click.
  - Songs with no headers automatically default to **1 Line** mode.
- **Dual-Mode Real-Time Sync**
  - **Local Sync (zero backend):** Instant `BroadcastChannel` + `localStorage` sync across browser tabs and dual monitors (works on GitHub Pages, Vercel, Netlify, or offline).
  - **Cross-Device Sync (`npm start`):** Run the bundled zero-dependency Node server (`server/index.js`) on your local network or Render to sync `/admin` on a phone/tablet with `/display` on a projector laptop via SSE.
- **Song Library Management**
  - Fields: Song Name, Singers, Language, Lyrics (with quick Telugu/English section tag buttons).
  - Search by title, singer, or lyric text; filter by language.
  - Export/Import JSON backup of your entire song library.

## Quick Start

```bash
npm install
npm run dev
```

Open:
- Admin console: `http://localhost:5173/admin`
- Display screen: `http://localhost:5173/display`

## Production Build & Cross-Device Server

```bash
npm run build
npm start
```

Serves both `/admin` and `/display` with live cross-device SSE sync on `http://localhost:3001`.
