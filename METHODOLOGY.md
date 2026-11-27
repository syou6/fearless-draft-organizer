# Methodology (draft for the Devpost submission)

## Problem

Fearless Draft is a League of Legends competitive format in which every champion a team picks in one game of a series becomes unavailable for pick and ban in the later games. This makes drafting a Bo3 or Bo5 much harder to track: coaches and analysts have to remember which champions are gone, which roles are still open, and what each opponent has shown, usually in spreadsheets or on paper. Mistakes (picking a champion that is no longer available, or losing the order of turns) are easy to make.

## Solution

Fearless Draft Organizer is a static web app that enforces the draft rules for the user and keeps the whole series in one place:

- It follows the official 20-turn draft order and rejects out-of-turn or illegal actions with a clear message.
- It carries picks forward across the games of a Bo1, Bo3 or Bo5 series and shows why each champion is unavailable (banned, picked, or Fearless-banned).
- It records game results, tracks the score and detects the series winner.
- It stores per-team champion pools and per-champion opponent notes (with priority), offers a warning-only draft timer with separate ban and pick durations, and exports the series as JSON, as a plain-text summary, or as a shareable link.

It runs entirely in the browser. There is no backend, no account and no network call.

## How it answers the Category 2 blueprint: "Modular Draft Organizer supporting Fearless Draft"

| Blueprint expectation | Feature |
| --- | --- |
| Modular design | The rules live in a framework-free module (`src/lib/draft.ts`). Persistence and app state are in `src/lib/appState.ts`, share-link encoding in `src/lib/share.ts`, and the React components in `src/components/` only render state. |
| Supports Fearless Draft | Picks from earlier games are unavailable for pick and ban in later games of the series, and the picker marks them as Fearless-banned. |
| Series formats | Bo1, Bo3 and Bo5 with score tracking, first-to-majority winner detection and side swaps between games. |
| Draft rules enforced | Official 20-turn order, one champion per role per side per game, no duplicate champions within a game. |
| Practical draft workflow | Champion picker with search, class filters and availability reasons; undo; reset current game; per-game result recording. |
| Preparation and analysis aids | Per-team champion pools (Comfort / Must-ban / Avoid) shown as badges in the picker; structured opponent notes with priority, search and counts; draft timer with separate ban and pick durations and a progress bar (warning only). |
| Sharing and export | JSON export, plain-text summary, and a shareable link that encodes the whole series. |
| Persistence | The series, notes and champion pools are saved in `localStorage` and restored on reload. |
| Easy to try | Static build, no backend; GitHub Pages deployment steps are in `DEPLOY.md`. |

## Fearless Draft rules implemented

- **Carry-over of picks only.** Every champion picked in an earlier game of the series is unavailable for both picking and banning in later games.
- **Bans do not carry over.** A champion that was only banned in an earlier game is available again.
- **Official 20-turn order, blue side first:** bans 1-6 (blue, red, blue, red, blue, red), picks 1-6 (blue, red, red, blue, blue, red), bans 7-10 (red, blue, red, blue), picks 7-10 (red, blue, blue, red).
- **Series formats:** Bo1 (1 win), Bo3 (2 wins) and Bo5 (3 wins). A new game cannot start until the previous result is recorded, and no game can start once the series is decided.
- **Side swaps.** By default the teams swap sides in each following game; the starting side of game 1 is chosen at setup.
- **Roles.** Each side fills each of Top, Jungle, Mid, ADC and Support exactly once per game.

## Tech stack

- Vite 6, React 18, TypeScript (strict)
- Vitest for tests
- Static output, no backend
- `localStorage` for persistence of the series, notes and champion pools

## Data provenance

Champion ids, names, titles and class tags come from Riot Games Data Dragon version 16.23.1 (173 champions), stored in `src/data/champions.json`. No Riot artwork or images are bundled and the app makes no live API calls. See [DATA_PROVENANCE.md](DATA_PROVENANCE.md). GRID esports data is never committed to this repository.

This project is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games. League of Legends is a trademark of Riot Games, Inc.

## Testing and verification

- A Vitest suite of 57 tests (34 draft rules, 3 champion data, 11 share links, 9 champion pools; verified by `npm test` 2026-11-27) covers turn order, Fearless carry-over, series winners, serialization, share links and champion pool rules.
- Serialized state is not trusted: loading replays every action through the same rule checks used while drafting, so corrupted or hand-edited data (including shared links) is rejected instead of loaded.
- Share-link tests cover round trips (including non-ASCII team names, recorded results and multiple games) and rejection of tampered, truncated and invalid input.
- `npm run typecheck` (`tsc --noEmit`) and `npm run build` are part of the verification.

## JetBrains tooling — HONEST DRAFT (to be completed after genuine sessions)

This section is intentionally incomplete.

- The build so far was done with **Claude Code**. It was **not** done with Junie or WebStorm.
- Genuine WebStorm and Junie sessions, and committed `.idea` / `.junie` evidence from them, are still **pending**. Nothing about them is documented here because nothing has happened yet; see [AI_SHOWCASE.md](AI_SHOWCASE.md).
- This section must be rewritten truthfully after those sessions take place. Until then it must not claim any JetBrains usage, session dates or features.
