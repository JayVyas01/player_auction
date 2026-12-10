# Progress

Plan: [docs/superpowers/plans/2026-12-10-offline-auction.md](docs/superpowers/plans/2026-12-10-offline-auction.md) ·
Design: [docs/superpowers/specs/2026-12-08-offline-auction-design.md](docs/superpowers/specs/2026-12-08-offline-auction-design.md)

## Done
- 2026-12-10 — PR 0: design and implementation plan merged.
- 2026-12-10 — PR 1: app skeleton (installable, works offline), CI, English/Hindi/Gujarati switch, Indian number format.
- 2026-12-10 — PR 2: auction rules (sell, unsold, rounds, undo, edit, end) and player order (file, random, by column).

## In progress
- PR 3: storage, design mockups for approval, home and setup screens.

## Next
- PR 4: photos, import, players screen.

## Decisions
- 2026-12-10 — Fonts bundled per script only (Latin, Devanagari, Gujarati) to keep the offline download small (~280 KB).
- 2026-12-10 — App icons rendered from `public/favicon.svg` with macOS Quick Look (no extra tooling).
