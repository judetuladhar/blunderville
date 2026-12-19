# Agent Operational Rules (PACE Protocol)

You MUST read and obey these rules at the start of every task in this repository.

## 1. Strict PACE Gatekeeping
- **`[PACE: ALIGN]` Mode:** When the user's prompt starts with `[PACE: ALIGN]`, you are **STRICTLY FORBIDDEN** from creating, modifying, or deleting application code, configs, or migrations. Inspect the workspace and output ONLY:
  1. Current branch & git status check.
  2. Exact files to be created or modified (with projected line counts).
  3. Data structures, DB/WebSocket contracts, and edge cases.
  4. Verification commands/tests you will run during Execute.
  Then STOP and wait for `[PACE: EXECUTE]`.
- **`[PACE: EXECUTE]` Mode:** Implement ONLY what was approved in the Alignment step. Do not bundle unrequested features.
- **`[R-PACE: REPRODUCE]` Mode (Bug Fixing):** Trace the exact root cause and write a failing Vitest test (or deterministic trace) WITHOUT patching application code until confirmed.

## 2. Git Branch Discipline
- **NEVER commit directly to `main`** (after the initial docs bootstrap commit).
- Every `[PACE: EXECUTE]` MUST run on a dedicated feature branch (`feat/<slice>`, `fix/<issue>`, `refactor/<module>`). At the start of every `[PACE: EXECUTE]` phase, check `git branch --show-current`; if on `main`, create and switch to the feature branch first.
- Once all verification gates (`npm run check`, `npm run test`, `npm run build`) pass with `0` errors and `0` warnings at the end of `[PACE: EXECUTE]`, automatically perform closeout:
  1. Check off the completed milestone in `docs/ROADMAP.md`.
  2. Stage and commit all feature changes on the feature branch with a clean conventional commit message.
  3. Switch to `main`, merge the feature branch with `--no-ff`, delete the merged local feature branch, and push `main` to `origin/main` (if remote push fails due to credentials, report it cleanly without failing the task).

## 3. Code Quality & Verification Gates
- Run `npm run check` (`svelte-check`) and `npm run test` (`vitest run`) after every execution. Both MUST exit with `0` errors and `0` warnings before reporting completion.
- **2-Strike Fix Limit:** If a test or build error fails two consecutive fix attempts, STOP immediately, summarize what failed, and ask the user before trying speculative workarounds.
- **Component Budget:** Keep `.svelte` components under ~350 lines. Prefer pure `.ts` modules with unit tests for all domain/state logic.
- **Svelte 5 Runes Only:** Use `$state`, `$derived`, `$effect`, `$props`. Never use Svelte 4 stores, `export let`, or `<svelte:self>`.
- **Lichess-Style Status Indicators (No AI Tinted-Box Badges):** Never wrap non-button status words (e.g., `LIVE`, `FROZEN`, `ENDED`, `Connected`, `Reconnecting`, `Saved`, `Online`) in light-tinted pastel boxes with matching colored borders. Render plain typographic status text next to a small solid status dot (green = live/connected/online, amber = reconnecting/frozen/unsaved, red or muted ink = ended/offline/error).

## 4. Explicit Closing Sentinel
- End EVERY response with a single closing sentinel line: `[END OF ANTIGRAVITY ALIGN — <milestone>]` for alignment responses or `[END OF ANTIGRAVITY EXECUTE — <milestone>]` for execution responses.
