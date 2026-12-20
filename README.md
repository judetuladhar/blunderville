# Blunderville v2

Instructive chess coaching and study platform built with SvelteKit 2, Svelte 5 Runes, Tailwind CSS v4, Cloudflare Workers with Static Assets, Cloudflare D1, and Cloudflare Durable Objects (`ClassroomSessionDO`).

## Key Capabilities
- **Vandal-Proof Interactive `/demo` Sandbox:** Explore Coach vs. Student controls, anti-spoiler notation pruning, Free-Edit, Cloud Engine eval, and Masters Database without logging in or writing to D1.
- **Live Multiplayer Classrooms (`/rooms/[code]`):** WebSocket Hibernation-backed `ClassroomSessionDO` with real-time moves, arrows, chapter switching, Sync / Sync & Freeze, per-student tool/visibility overrides, kick/lock controls, chat moderation, and persistent Lesson Notepad.
- **Coach Prep Studio (`/prep`) & Host Launchpad (`/host`):** Multi-chapter lesson builder with PGN/FEN import, NAGs, collapsible labeled comments, private coach notes, 1-click safety presets, and direct student invites.
- **Analysis & Saved Studies (`/analysis`):** Personal study collections (`study_folders` and `saved_studies`), Cloud Stockfish evaluation, Masters Explorer, and 1-click cloning from ended classrooms.
- **Closed-Pyramid Roster, Friends & Homework:** Admin -> Coach -> Student provisioning, Guardian/Kid Mode safety locks, self-service Recovery Keys, `/friends` directory with scannable SVG QR connect codes, `/profile` Chess.com & Lichess rating telemetry, and `/homework` library & assignments.

## Local Development

```bash
npm install
cp .dev.vars.example .dev.vars
npm run db:migrate:local
npm run db:seed:local
npm run dev
```

To preview the full Cloudflare Worker + Durable Object WebSocket runtime locally:
```bash
npm run preview
```

## Verification Commands
```bash
npm run check
npm run test
npm run build
```

## Production Deployment
See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for Cloudflare D1 provisioning, `AUTH_SECRET` setup, remote migrations, and `wrangler deploy` instructions.
