# Blunderville v2 — Staged Implementation Roadmap

## Stage 1: Foundation, Auth, DO Skeleton & Dashboard Shell
- [x] **1.1 Project Bootstrap:** SvelteKit 2 (Svelte 5, TS strict), Tailwind v4 semantic theme tokens (Cream Paper + Moonlit Paper dark mode), `@lucide/svelte`, Vitest, Cloudflare Workers + D1 + `ClassroomSessionDO` bindings in `wrangler`.
- [x] **1.2 D1 Schema v1 & Seed:** Clean SQL migration (`0001_initial_schema.sql`) for `users`, `sessions`, `coach_students`, `friendships`, `classrooms` (templates & live metadata), `classroom_chapters`, `homework_assignments`, and `lesson_notes`. Local dev seed (`admin_jude`, `coach_jude`, `student_alex`).
- [x] **1.3 Auth & Guest Entry:** Password hashing (Web Crypto PBKDF2/Scrypt compatible with Cloudflare Workers), HTTP-only session cookies, role guards, and 6-char join-code resolver + optional guest display-name prompt.
- [x] **1.4 Landing Page:** Crinkled cream-paper aesthetic, arched purple SVG `blunderville` wordmark (`<textPath>`), left placeholder slot for smiley-bishop mascot, segmented toggle (`Log In` default | `Join with Code`), green action buttons, support/contact footer, moonlit dark-mode toggle.
- [x] **1.5 3x2 Bento Dashboard Shell + Admin/Roster Basics:** `"Hi, <Name>"` header, top-center live classroom invite banner slot, 3x2 bento layout (left: Profile card + Friends card; tall center: Student vs. Coach card with dual-role tab switcher; right: Analysis card + Coach Pinned Homework card), plus minimal Admin->Create Coach and Coach->Create/Reset Student management drawers/pages so real accounts work end-to-end.
- [x] **1.6 Durable Object WebSocket Smoke Test:** Working `/api/live/[code]` WebSocket upgrade into `ClassroomSessionDO` proving authenticated + guest presence and state echo.

## Stage 2: Chess Core, Prep Studio, Host Launchpad & Live Classroom
- [x] **2.1 Core Chess Engine & Board UI:** Pure `moveTree.ts` (n-ary variations, glyphs, branch deletion), `fenUtils.ts` (free-edit validation), `Chessboard.svelte` (drag/click, flip, promotion picker, modifier arrows/highlights, engine arrow layer), `MoveList.svelte`.
- [x] **2.2 Coach Prep Studio:** Async multi-chapter classroom builder (PGN/FEN import, pre-drawn arrows/notes, 1-click jump to student profile/OpeningTree).
- [x] **2.3 3-Column Host Launchpad:** Left (Title, Description, Student invite search, Invite-Only/Public toggle), Center (Saved/Previous classrooms expandable settings preview), Right (6-char code + Reroll button + Host Live button).
- [x] **2.4 Live Multiplayer Classroom:** 3-column room (Left: title, live participants + states, chapters list; Center: Chessboard + bottom-middle Raise Hand / Chat / Coach Board Permissions / Free-Edit / Global & Individual Student Freeze + "Follow Coach" sync toggle [ON by default]; Right: Lichess-style tabs for Move Tree, Notations, Engine, Openings DB + bottom-right Student Notepad & Coach per-student tool/visibility locks).

## Stage 3: Surrounds, Profiles, Friends & Homework
- [x] **3.1 Standalone Analysis Workspace:** Full analysis board reusing `src/lib/chess/` primitives + PGN/FEN import/export + personal `study_folders` / `saved_studies` collections (and 1-click cloning from ended classrooms).
- [x] **3.2 Profile Page & External Sync:** Chess.com & Lichess public API rating fetch + D1 cache, progress graphs, direct OpeningTree deep-link, favorited games, coaches/friends list, created classrooms.
- [x] **3.3 Friends Directory & Presence:** Search bar, horizontal friend cards, right-side filters/sorting (online, Elo, role).
- [x] **3.4 Coach Pinned Homework System:** Multi-coach isolated `coach_homework_library` + unlimited active `homework_assignments` manager (YouTube, Google Docs, Lichess studies, Blunderville games) -> Student bottom-right 2x2 preview + "View All" drawer.

## Stage 4: Hardening, Sensory Polish & Launch
- [x] **4.1 Tactile & Visual Polish:** Move/capture/check audio, custom smiley-bishop SVG polish, board/piece theme hooks, spotlight `?` tutorial & sandbox demo, tablet/desktop responsive tuning.
- [x] **4.2 Resilience & Security Audit:** Reconnect/hibernation stress tests, rate limiting on auth/eval/join codes, PGN + Markdown note exports, production Cloudflare deployment.

## Stage 6: Workspace Redesign & UX Polish
- [x] **6.1 UXPilot Workspace Redesign (`/collections`, `/profile`, `/analysis`):** Multi-game PGN drag-and-drop import + board preview summaries on `/collections`, side-by-side platform rating tables & 2-column `/profile`, single-line `/analysis` top bar + `⋯` board menu, pitchless acoustic wood move sounds, Oxford commas & landing polish, and GitHub PR workflow.
- [x] **6.2 Dashboard & Secondary Views Polish:** UXPilot refinements for `/dashboard`, `/demo`, and secondary coaching surfaces.
- [x] **6.3 Unified Streaks Card, BrandSmiley Banner & `/demo/dashboard` Error-Proofing:** `<BrandSmiley />` greeting badge, unified Activity + Puzzle streak card, `onsubmitcapture` form guard, and idempotent live demo puzzle streak state.
- [x] **6.4 Classroom Lifecycle, Rebuilt Tour, Edge Timezone & Profile Fix:** Anti-spoiler `ended` student cloning + `Save Copy to Collections`, deletable draft/ended classrooms & recent history, 9-step Dashboard tour, `platform?.cf?.timezone` greeting, Kid-Mode save fix, and `/profile` vs `/profile/[username]` separation.
- [x] **6.5 Verified-Only Ratings & Public Docs Polish:** Removed ChessTempo across UI/handlers/copy (API-verified Lichess and Chess.com only), credited Lichess Studies and full Stage 6 features on `/about`, and added GitHub source links + updated dossier on `/how-it-works`.
- [x] **6.6 Full-App Visual Parity, PageSpeed 100/100 Contrast & Docs Sync:** Sentence-case headings, `Fredoka` initial badges, and `#185A3F` primary CTA parity across `/prep`, `/prep/[id]`, `/host`, `/homework`, `/roster`, `/friends`, and `/admin`, PageSpeed 100/100 contrast fix on `LandingAudienceGrid`, `HSTS` + `COOP` headers, and Stage 6 `README.md` + `docs/ARCHITECTURE.md` sync.
