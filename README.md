# Fearless Draft Organizer

A League of Legends draft organizer for best-of series with **Fearless Draft** support. It runs entirely in the browser: no backend, no accounts, no network calls. Build it once and host the static files anywhere.

## Features

- Official competitive draft order: 20 turns per game (bans 1-6, picks 1-6, bans 7-10, picks 7-10), blue side first.
- Bo1, Bo3 and Bo5 series with score tracking and first-to-majority winner detection.
- Fearless Draft: champions picked in earlier games are unavailable for pick and ban in later games. Bans do not carry over.
- Each team fills each of the five roles exactly once per game.
- Undo, reset game, and per-game result recording.
- Champion picker with search, class filters, and availability reasons (banned, picked, Fearless-banned).
- Draft timer with separate, configurable ban-phase and pick-phase durations (5-600 s), a progress bar and mm:ss display (warning only; it never forces an action).
- Per-team champion pools: tag champions as Comfort, Must-ban or Avoid; tags show as badges in the champion picker.
- Structured opponent notes per team and champion, with priority (High / Medium / Low / None), a search over saved notes and a note count; the picker marks champions the opponent has a note on.
- Export the draft as a JSON file or a copyable plain-text summary.
- Shareable link: "Copy share link" copies a URL that encodes the whole series (`?s=...`); opening it loads that series. Links are validated by replaying every action through the draft rules, so corrupted or tampered links are rejected with a warning.
- Series state is saved in `localStorage` and restored on reload.

More documentation: [METHODOLOGY.md](METHODOLOGY.md) (problem, solution and rules; a draft for the hackathon submission) and [DEPLOY.md](DEPLOY.md) (GitHub Pages deployment steps).

## Install and run

Requires Node.js 18 or newer.

```bash
npm install
npm run dev        # start the dev server
npm run build      # production build into dist/
npm run preview    # serve the production build locally
npm run typecheck  # tsc --noEmit
```

## Tests

```bash
npm test
```

Runs the Vitest suite. The draft rules (turn order, Fearless carry-over, series winners, serialization) are covered in `src/lib/draft.test.ts`.

## Project layout

- `src/lib/draft.ts` - pure TypeScript draft state machine (no framework imports).
- `src/lib/champions.ts` - typed access to `src/data/champions.json`.
- `src/lib/pools.ts` - pure per-team champion pool tags.
- `src/components/` - React UI components.
- `src/App.tsx` - wires state, persistence and components together.

## Data provenance

Champion names, titles and class tags come from Riot Data Dragon 16.23.1. No Riot artwork or images are bundled. See [DATA_PROVENANCE.md](DATA_PROVENANCE.md) for details and the GRID data rule.

## JetBrains IDE configuration

The JetBrains IDE config folders `.idea` and `.junie` will be committed once the project is opened in WebStorm. See [AI_SHOWCASE.md](AI_SHOWCASE.md) for the planned workflow documentation.

## License

MIT, copyright 2026 AMOR LLC. See [LICENSE](LICENSE).

This project is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games. League of Legends is a trademark of Riot Games, Inc.
