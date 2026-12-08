# AIStudyWala.github.io

A Class 6–12 learning and assessment workspace — AI question generator UI, question bank and test builder — deployed as a static site on GitHub Pages.

## What works on this static deployment

- Full admin UI: Overview, AI Content Generator, Question Bank, Test Builder, Automation, Settings.
- **Create demo questions** — works instantly, no server or API key needed.
- Question bank and tests are saved in the visitor's own browser (`localStorage`).

## What does not work here

GitHub Pages only serves static files — there is no backend to run, so:
- **Generate with AI** (live generation via an OpenAI-compatible API) is disabled here. It needs a server that holds an API key (see `server.js` in the original MVP) running on a Node-capable host (Render, Railway, a VPS, etc.), never in a static site.
- There is no shared database — each visitor's question bank lives only in their own browser.

## Local full version (with live AI)

The original Node.js MVP (`server.js`) that powers live AI generation, kept for reference / local use:

```bash
npm start
```

Then copy `.env.example` to `.env`, set `AI_API_KEY`, and restart.

## Structure

```text
index.html
app.js
styles.css
.nojekyll        (tells GitHub Pages not to run Jekyll on these files)
```
