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
- At the start of every `[PACE: EXECUTE]` phase, check `git branch --show-current`. If on `main`, create and switch to a descriptive feature branch (`feat/<slice>`, `fix/<issue>`, `refactor/<module>`).
- Leave final `git merge` / `git push` confirmation to the user unless explicitly told to commit and push the feature branch.

## 3. Code Quality & Verification Gates
- Run `npm run check` (`svelte-check`) and `npm run test` (`vitest run`) after every execution. Both MUST exit with `0` errors and `0` warnings before reporting completion.
- **2-Strike Fix Limit:** If a test or build error fails two consecutive fix attempts, STOP immediately, summarize what failed, and ask the user before trying speculative workarounds.
- **Component Budget:** Keep `.svelte` components under ~350 lines. Prefer pure `.ts` modules with unit tests for all domain/state logic.
- **Svelte 5 Runes Only:** Use `$state`, `$derived`, `$effect`, `$props`. Never use Svelte 4 stores, `export let`, or `<svelte:self>`.
