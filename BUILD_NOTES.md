# Build Notes

## Status — VERIFIED 2026-11-25 ~10:19 JST (directing agent ran the tooling)

- `npm install` done (104 packages, `package-lock.json` created).
- `npm run typecheck` — PASS (exit 0).
- `npm test` — PASS: 2 files, **37/37 tests** (draft.test.ts 34, champions.test.ts 3).
- `npm run build` — PASS (`tsc --noEmit && vite build`; dist 192K, 38 modules).
- `vite preview` smoke test — PASS: index and JS asset both HTTP 200.
- `build` script has been switched to `tsc --noEmit && vite build` as suggested below.
- Local git repo initialized; initial commit `68ea763` on a local branch (no remote yet — GitHub repo creation/push is a later step).
- GRID check: `git ls-files | grep -Ei '\.(zst|jsonl|parquet|sqlite|duckdb)$'` prints nothing — no GRID data files tracked.

Original Claude Code note (pre-verification, now superseded): all files from tasks 1-4 were written but nothing had been installed, compiled or run in that session (no shell). That gap is now closed by the verification above.

No file was left unfinished.

## Consistency checks done by reading (no tooling)

- Every relative import resolves to a file that exists: `App.tsx`, `main.tsx`, the 7 components, `lib/draft.ts`, `lib/champions.ts`, `lib/appState.ts`, and the two JSON/CSS imports.
- Every `draft.ts` function the UI and tests use is exported from `draft.ts`.
- `draft.test.ts` imports only names that `draft.ts` exports.
- `champions.json` is imported in one place (`src/lib/champions.ts`) and cast to the documented shape `{source, version, url, generated, licenseNote, count, champions: [{id, name, title, tags}]}`. `src/lib/champions.test.ts` checks `count` against the array length and id uniqueness. The JSON file itself was only read for its first 25 lines.

## Decisions worth knowing

- **Test glob:** `vite.config.ts` uses `src/**/*.test.{ts,tsx}`. The brief's literal `*.test.tsx` pattern would skip `draft.test.ts`.
- **`build` script** is `vite build` without `tsc`, because the code was never type-checked. Change it to `tsc --noEmit && vite build` once `npm run typecheck` passes.
- **Teams:** `createSeries(format, blueTeamName, redTeamName, ...)` takes team A and team B. Game 1 puts team A on blue unless `sideForGame(1)` returns `'B'`. Later games swap sides by default. `advanceGame` and `startGame` accept an explicit blue-side team.
- **`applyAction(state, championId, role?)`** takes the kind and side from the draft order, so it cannot be "out of turn" on its own. The extra export `applyDraftAction(state, action)` takes a full `DraftAction` and throws when kind or side does not match the current turn. The wrong-side tests use it.
- **Fearless pool** is built from the games before the current one. Picks of the current game are not Fearless-banned until the next game starts, but they are already unavailable as "picked" within that game.
- **Undo** is refused once a result is recorded. **Reset current game** clears the actions and any recorded result for that game.
- **`deserializeSeries`** replays every action through the draft rules, so tampered data throws. For URLs, wrap the string with `encodeURIComponent`; no URL sharing UI exists yet.
- **Notes** are stored per team slot (A/B) and cleared when a new series starts.
- `src/__tests__/` exists but is empty and unused.
- The timer only warns on expiry and never forces an action. This is shown in the UI.

## 2026-11-27 — Champion pools, structured notes, timer polish

Added:
- **Champion pools** (`src/lib/pools.ts`, `src/lib/pools.test.ts`, `src/components/ChampionPool.tsx`): per-team Comfort / Must-ban / Avoid tags, persisted in `localStorage` under the same key; `setPoolTag` / `clearPoolTag` reducer actions surface errors in `state.error`; `startSeries` resets pools. `ChampionPicker` shows a pool badge for the acting team and a "Note" marker for champions the opponent has a note on (availability logic unchanged).
- **Structured notes**: `Notes` is now `Record<TeamId, Record<string, Note>>` with `Note = { text, priority }`. Persisted plain strings load as priority `none`; malformed entries are dropped. `setNote` carries a priority and deletes the note when the trimmed text is empty. `OpponentNotes` has a priority select, saved-note search and a count. `share.ts` and `ExportPanel` are untouched (neither reads notes).
- **Draft timer**: separate ban / pick durations (default 30 s, 5-600), `phase` prop from `App.tsx`, mm:ss from 60 s, a progress bar; still warning-only.

Verification (run by the directing agent 2026-11-27 ~18:13 JST): `npm run typecheck` PASS; `npm test` PASS — 4 files, **57/57 tests** (34 draft + 3 champions + 11 share + 9 pools, as stated); `npm run build` PASS — 41 modules, dist JS 192.38 kB / gzip 59.97 kB; `vite preview` smoke PASS — index/js/css all HTTP 200; GRID leak check PASS (0 tracked data files). METHODOLOGY.md's 57-test count is confirmed, not estimated.
