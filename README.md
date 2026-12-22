# Blunderville
<img width="1470" height="796" alt="Screenshot 2026-12-22 at 6 16 25 AM" src="https://github.com/user-attachments/assets/eec5ed36-45f4-48e3-9b03-37193e772350" />

Blunderville is a multiplayer chess coaching and study workspace inspired by Lichess Studies and built for live lessons. It pairs prepared multi-chapter PGN boards with Durable Object classrooms, zero-friction 6-character guest join codes, personal PGN collections, and verified Lichess and Chess.com profile telemetry.

- **Live deployment:** https://blunderville.jude-tuladhar.workers.dev
- **Interactive classroom demo (no login required):** https://blunderville.jude-tuladhar.workers.dev/demo
- **Read-only dashboard preview:** https://blunderville.jude-tuladhar.workers.dev/demo/dashboard
- **Architecture & engineering dossier:** https://blunderville.jude-tuladhar.workers.dev/how-it-works

## Why server-side anti-spoiler projection exists

Lichess Studies is outstanding for collaborative PGN analysis, but in live 1-on-1 or group lessons coaches hit three recurring friction points: preventing students from clicking ahead into prepared sidelines without juggling separate chapters, toggling or freezing board tools (`Engine`, `Opening Database`, `Annotate`, `Free-Edit`, and `Freeze`) from the server in real time, and onboarding younger students safely without requiring an email address or exposing them to public DMs.

Sending a full variation tree to student browsers and hiding future moves with CSS would let anyone inspect the WebSocket payload and read the solution. Instead, `ClassroomSessionDO` runs `projectStateForActor` on every outbound frame and SSR snapshot, pruning unplayed future nodes beyond the coach cursor (`full`, `played_only`, or `hidden`), stripping private coach notes, and enforcing tool locks at the server boundary.

## Architecture and Stage 6 capabilities

Blunderville runs as a single unified Cloudflare Worker using SvelteKit 2, Svelte 5 runes (`< 350`-line `.svelte` ceiling), strict TypeScript, Tailwind CSS v4, and `chess.js`.

- **Cloudflare D1 (SQLite):** Users, sessions, friendships, coach-student rosters, verified Lichess and Chess.com rating caches, prepared chapters, many-to-many PGN collections, homework assignments, lesson notes, daily puzzles, and activity/puzzle streaks (`migrations/0001` through `0008`).
- **Cloudflare Durable Objects (`ClassroomSessionDO`):** Live classroom state, WebSocket Hibernation presence, move sync (`Sync` / `Sync & Freeze`), per-student permission locks, and chat run inside SQLite-backed Durable Object storage with D1 checkpointing.
- **Security & youth safety:** Web Crypto `PBKDF2-SHA256` password hashes, `SHA-256` D1 session tokens, HMAC-SHA256 guest cookies, closed-pyramid Coach/Admin provisioning, Kid Mode + Guardian Lock, and one-time Recovery Keys, plus `platform.cf.timezone` edge greetings.
- **Analysis, PGN Collections & audio:** Multi-game `.pgn` drag-and-drop batch import, post-lesson `Save Copy to Collections`, `.pgn` + `.md` lesson export bundles, Lichess wood move audio, Cloud Stockfish + single-threaded browser Stockfish WASM fallback, and browser-CORS Lichess Explorer and rating sync fallbacks.

## Local development

Install dependencies and copy the example environment variables:

```bash
npm install
cp .dev.vars.example .dev.vars
```

Apply all D1 migrations locally and seed the development accounts (`admin_jude`, `coach_jude`, `student_alex` — see `scripts/seed-local.sql` for local dev credentials):

```bash
npm run db:migrate:local
npm run db:seed:local
```

Run the Vite dev server or the full Cloudflare Worker + Durable Object preview:

```bash
npm run dev
npm run preview
```

## Verification and deployment

Run type-checking (`0` errors, `0` warnings), all `19` Vitest suites (`111` tests using in-memory `node:sqlite` against production D1 migrations), and the production build:

```bash
npm run check
npm run test
npm run build
```

Deploy to Cloudflare Workers after applying remote D1 migrations:

```bash
npm run db:migrate:remote
npm run deploy
```
