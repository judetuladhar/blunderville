# Blunderville v2 — System Architecture & Invariants

## 1. Product Overview
Blunderville sits at the intersection of Lichess Studies, frictionless Kahoot-style room codes, and Chess.com Classroom polish. It serves chess coaches and students with zero-friction guest room entry alongside persistent coach-managed accounts.

## 2. Tech Stack (Non-Negotiable)
- **Framework:** SvelteKit 2 + Svelte 5 Runes (`$state`, `$derived`, `$effect`, `$props`). Legacy Svelte 4 stores (`writable`/`derived`), `$:` reactive statements, `export let`, and `<svelte:self>` are BANNED.
- **Language:** TypeScript (`strict: true`). No `any` types.
- **Styling:** Tailwind CSS v4 + semantic CSS custom properties in `src/app.css` supporting:
  - **Light ("Crinkled Cream Paper"):** Warm parchment canvas (`#F7F2E7`), elevated card surface (`#FFFDF8`), subtle paper grain texture, thick rounded purple brand accent (`#5B2C83`), deep emerald primary CTA (`#185A3F` hover `#1F6E4E`), warm ink text (`#1E1B18`).
  - **Dark ("Moonlit Paper"):** Deep plum-charcoal canvas (`#15121F`), elevated card (`#1F1A2E`), soft parchment text (`#EFE9DC`), luminous lavender brand accent (`#A97CE8`), crisp sage-emerald action (`#3DA375`).
  - Custom board light/dark colors, `Clean | Wood | Marble` board & workspace textures, Lichess `cburnett | merida | alpha` piece sets, `360px-680px` board resize handle, and Lichess wood move audio.
- **Icons:** `@lucide/svelte` (do NOT use deprecated `lucide-svelte`).
- **Runtime & Deployment:** Cloudflare Workers with Static Assets (`@sveltejs/adapter-cloudflare`), `wrangler.jsonc` (or `wrangler.toml`), `nodejs_compat`.
- **Persistence & Real-Time:**
  - **Cloudflare D1 (SQLite):** Users, sessions, friendships, coach-student rosters, verified external handles/cached ratings (Lichess & Chess.com public APIs), saved classroom templates & chapters, many-to-many PGN collections, assigned homework links, persistent student lesson notes, daily puzzles, and activity/puzzle streaks (`migrations/0001` through `0008`).
  - **Cloudflare Durable Objects (`ClassroomSessionDO`):** One stateful Durable Object per active live classroom using native WebSockets (Hibernation API compatible). HTTP short-polling for live room state is BANNED.

## 3. Account, Role & Guest Model
- **Roles:** Capabilities stored cleanly so an account can hold `admin`, `coach`, `student`, or `coach + student` (dual-role toggle on dashboard).
- **Provisioning Rules (Closed Pyramid):**
  - No public self-registration on the landing page.
  - `admin` creates/manages `coach` accounts.
  - `coach` (or `admin`) creates/manages `student` accounts (`username` + hashed `password`, optional `parent_email`, optional `chesscom_username` and `lichess_username`, Kid Mode + Guardian Lock, one-time Recovery Keys, and consent-gated coach password reset).
  - Every account has an 8-character unambiguous `connect_code` (e.g. `BVSTD892`) for code/QR-based friend and coach-student connection requests. Unlinking a student removes only the `coach_students` link while preserving `friendships`.
- **Multi-Coach Homework & Study Collections:**
  - `coach_homework_library` and `homework_assignments` (`is_active`) isolate each coach's assigned items per `coach_id` while letting students preview active items on their Bento card and view all active items in `/homework`.
  - Post-lesson classrooms remain accessible as read-only archives, and students can clone lessons into personal `study_folders` / `saved_studies` (`Save Copy to Collections`), import multi-game `.pgn` files, and export `.pgn` or `.md` lesson bundles.
  - Greeting banners read `platform.cf.timezone` at Cloudflare's edge (with browser `Intl` fallback), and changes ship through verified GitHub Pull Requests.
- **Code-Only Guests:** Visitors can join any active live classroom from `/` via a 6-character unambiguous join code (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`). Prompted for an optional Display Name (with `Skip` -> auto-generated chess nickname like `Guest Bishop 12`), issued a signed/hashed ephemeral guest token cookie so refreshes preserve identity and tool locks.

## 4. Core Architectural Invariants
1. **350-Line Component Ceiling:** No `.svelte` file may exceed ~350 lines. Extract focused sub-components and pure `.ts` domain modules early.
2. **Shared Chess Primitives:** Board rendering, n-ary `ChessNode` move trees, promotion picker, annotations (modifier-key arrows/highlights), evaluation client, and openings explorer must live in decoupled `src/lib/chess/` modules shared across Prep Studio, Live Classroom, and Solo Analysis.
3. **Authoritative Server Visibility Masks:** When a coach locks written moves, notation editing, engine evaluation, or openings DB globally or for specific students—or triggers Global/Individual "Freeze" (spectator lockdown)—the `ClassroomSessionDO` MUST filter/strip restricted fields before serializing outbound WebSocket messages to restricted participants, and reject unauthorized inbound mutations. Never rely on CSS-only hiding.
4. **Refresh & Disconnect Survival:**
   - Live classroom state (chapters, move trees, active node, arrows, participant permissions, "Follow Coach" sync flag) persists immediately to Durable Object transactional storage (`ctx.storage`) and flushes checkpoints back to D1.
   - Student lesson notepad auto-saves immediately to `localStorage` keyed by room + user/guest ID, and debounce-syncs to D1 for authenticated students.
