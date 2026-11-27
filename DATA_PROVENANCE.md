# Data Provenance

## Champion data

- File: `src/data/champions.json`
- Source: Riot Games Data Dragon, version **16.23.1**
- URL: https://ddragon.leagueoflegends.com/cdn/16.23.1/data/en_US/champion.json
- Generated: 2026-11-25
- Content: champion ids, names, titles and class tags only (173 champions).
- Not included: no Riot artwork, splash art, icons or other images are bundled. The app renders text only.

The champion list is factual game data from the Data Dragon community endpoint. It is used as the single source of champion data in the app.

## GRID data rule

GRID esports data is never committed to this repository. Raw or derived GRID files (including `*.zst`, `*.jsonl`, `*.parquet`, `*.sqlite`, `*.duckdb`, and the `grid-data/` and `stl-hackathon-2026-grid-starter/` folders) are excluded by `.gitignore`. Only aggregates may be committed.

## Disclaimer

This project is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games. League of Legends is a trademark of Riot Games, Inc.
