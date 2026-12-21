# Blunderville

Blunderville is a multiplayer chess coaching and study platform built for coaches and students. It combines prepared multi-chapter lesson boards, live Durable Object classrooms with zero-friction 6-character join codes, and a personal analysis workspace with saved PGN collections and Lichess telemetry.

Live deployment: https://blunderville.jude-tuladhar.workers.dev

Interactive sandbox (no login required): https://blunderville.jude-tuladhar.workers.dev/demo

## Why server-side anti-spoiler projection exists

When a coach loads a prepared tactical puzzle or annotated game into a live lesson, the full variation tree lives on the server inside the room's Durable Object. Sending that full tree to student browsers and hiding future moves with CSS would let anyone inspect the WebSocket payload and read the solution.

Instead, `ClassroomSessionDO` runs `projectStateForActor` on every outbound frame and SSR snapshot. Depending on the room's `studentMoveVisibility` setting (`full`, `played_only`, or `hidden`) and per-student overrides, the server prunes unplayed future nodes and strips private coach notes before the JSON ever leaves Cloudflare's edge.

## Architecture and stack

Blunderville runs as a single unified Cloudflare Worker using SvelteKit 2, Svelte 5 runes, strict TypeScript, Tailwind CSS v4, and `chess.js`.

- Persistent relational data (users, friendships, coach-student rosters, prepared chapters, saved PGN collections, homework, and daily streaks) lives in Cloudflare D1 (`migrations/0001` through `0008`).
- Live classroom state, WebSocket presence, move synchronization, per-student permission locks, and chat run inside `ClassroomSessionDO` using Cloudflare's WebSocket Hibernation API and SQLite-backed Durable Object storage.
- Authentication uses Web Crypto `PBKDF2-SHA256` password hashes, `SHA-256` D1 session tokens, and HMAC-signed guest room cookies.
- Board analysis supports Cloud Stockfish evaluation, a local browser Stockfish fallback, Lichess Masters and Online opening explorer queries, and custom board/piece preferences.

## Local development

Install dependencies and copy the example environment variables:

```bash
npm install
cp .dev.vars.example .dev.vars
```

Apply all D1 migrations locally and seed the development accounts (`coach_alex`, `student_alex`, `student_maya`, `admin`):

```bash
npm run db:migrate:local
npm run db:seed:local
```

Run the Vite dev server (fast UI iteration) or the full Cloudflare Worker + Durable Object preview:

```bash
npm run dev
npm run preview
```

## Verification and deployment

Run type-checking, Vitest unit/integration suites, and the production build:

```bash
npm run check
npm run test
npm run build
```

To deploy to Cloudflare Workers after applying remote D1 migrations:

```bash
npm run db:migrate:remote
npm run deploy
```
