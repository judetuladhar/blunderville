# Cloudflare Workers + D1 + Durable Objects Deployment Guide

Blunderville deploys as a single unified Cloudflare Worker (`@sveltejs/adapter-cloudflare`) with Static Assets, Cloudflare D1 (SQLite), and a SQLite-backed Durable Object (`ClassroomSessionDO`).

## 1. Prerequisites
- Node.js 20+ and npm installed
- Cloudflare account and Wrangler CLI authenticated:
  ```bash
  npx wrangler login
  ```

## 2. Create & Bind the D1 Database
1. Create the production D1 database:
   ```bash
   npx wrangler d1 create blunderville-v2-db
   ```
2. Copy the returned `database_id` into `wrangler.jsonc` under `d1_databases[0].database_id`.

## 3. Apply Remote D1 Migrations
```bash
npm run db:migrate:remote
```

## 4. Configure Production Secrets
Set a cryptographically random `AUTH_SECRET` (at least 32 random bytes, e.g. `openssl rand -base64 32`):
```bash
npx wrangler secret put AUTH_SECRET
```
> **Fail-Closed Behavior:** Non-dev HTTPS requests fail closed if neither `AUTH_SECRET` nor `GUEST_SIGNING_SECRET` (`>= 16` characters) is configured. Session (`bv_session`) and guest (`bv_guest`) cookies automatically enable the `Secure` flag on HTTPS origins.

## 5. Verify & Deploy
1. Run all static, unit, and build checks plus a dry-run bundle check:
   ```bash
   npm run check
   npm run test
   npm run build
   npx wrangler deploy --dry-run --outdir .wrangler/dry-run
   ```
2. Deploy to Cloudflare Workers:
   ```bash
   npm run deploy
   ```

## 6. Post-Deploy Notes
- **Custom Domains:** Attach your custom HTTPS domain in the Cloudflare Workers dashboard (Settings -> Domains & Routes). `Secure` cookies and WebSocket `wss://` upgrades require HTTPS.
- **Durable Objects:** `ClassroomSessionDO` uses `new_sqlite_classes` (`tag: "v1"` in `wrangler.jsonc`) and WebSocket Hibernation (`ctx.acceptWebSocket`), persisting live room state in `ctx.storage` and checkpointing back to D1.
- **Seed Data (Optional):** Only use `scripts/seed-local.sql` for local development (`npm run db:seed:local`). Never seed default dev passwords into production.
