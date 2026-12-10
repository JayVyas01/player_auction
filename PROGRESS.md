# Progress

Plan: [docs/superpowers/plans/2026-12-10-offline-auction.md](docs/superpowers/plans/2026-12-10-offline-auction.md) ·
Design: [docs/superpowers/specs/2026-12-08-offline-auction-design.md](docs/superpowers/specs/2026-12-08-offline-auction-design.md)

## Done
- 2026-12-10 — PR 0: design and implementation plan merged.
- 2026-12-10 — PR 1: app skeleton (installable, works offline), CI, English/Hindi/Gujarati switch, Indian number format.
- 2026-12-10 — PR 2: auction rules (sell, unsold, rounds, undo, edit, end) and player order (file, random, by column).
- 2026-12-10 — PR 3: on-device storage (with two-window protection), session, CSV/Excel import mapping, photo link handling and compression.

## In progress
- Design mockups waiting for owner approval: https://claude.ai/artifact/XmN8Ke1gES5hnLRqGikEKS
- Photo download test waiting for one public Google Drive photo link from the owner.

## Next
- PR 4: home, setup and players screens (after mockup approval).
- PR 5: auction screen and big screen.

## Decisions
- 2026-12-10 — Fonts bundled per script only (Latin, Devanagari, Gujarati) to keep the offline download small (~280 KB).
- 2026-12-10 — App icons rendered from `public/favicon.svg` with macOS Quick Look (no extra tooling).
- 2026-12-10 — Import and photo code built before the mockup review, since it has no screens; PR order follows content.
- 2026-12-10 — CI uses a plain `git clone`: this repo uses SHA-256 commit ids, which `actions/checkout` cannot fetch.
