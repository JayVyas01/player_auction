# Progress

Plan: [docs/superpowers/plans/2026-12-10-offline-auction.md](docs/superpowers/plans/2026-12-10-offline-auction.md) ·
Design: [docs/superpowers/specs/2026-12-08-offline-auction-design.md](docs/superpowers/specs/2026-12-08-offline-auction-design.md)

## Done
- 2026-12-10 — PR 0: design and implementation plan merged.
- 2026-12-10 — PR 1: app skeleton (installable, works offline), CI, English/Hindi/Gujarati switch, Indian number format.
- 2026-12-10 — PR 2: auction rules (sell, unsold, rounds, undo, edit, end) and player order (file, random, by column).
- 2026-12-10 — PR 3: on-device storage (with two-window protection), session, CSV/Excel import mapping, photo link handling and compression.
- 2026-12-10 — PR 4: all screens built from the approved mockups — home, setup, players (import, photos, manual entry), auction, big screen, results (one results file in Excel or CSV, top 10 buys, team table), backup and restore. Full English, Hindi and Gujarati text. Tested end to end in the browser at phone and laptop sizes.

## In progress
- Live app (published from `dev` on every merge): https://jayvyas01.github.io/player_auction/
- Owner review of Hindi and Gujarati wording (`src/lib/locales/hi.json`, `gu.json`); written by Claude, needs a native speaker's check.
- Photo download: tested with the Ramwadi file; all 98 photos are private, so a full test waits for the owner to share the Drive folder.

## Next
- Polish pass and Lighthouse check.
- Then: ask the owner before merging `dev` into `main`.

## Decisions
- 2026-12-10 — Fonts bundled per script only (Latin, Devanagari, Gujarati) to keep the offline download small (~280 KB).
- 2026-12-10 — App icons rendered from `public/favicon.svg` with macOS Quick Look (no extra tooling).
- 2026-12-10 — Import and photo code built before the mockup review, since it has no screens; PR order follows content.
- 2026-12-10 — CI uses a plain `git clone`: this repo uses SHA-256 commit ids, which `actions/checkout` cannot fetch.
- 2026-12-10 — Shared CSS classes (`.btn`, `.card`, `.field`) instead of Button/Card/Field components: less code, same look.
- 2026-12-10 — Backup/restore and the share helper built with the screens (planned for Task 13) because Home's restore button needed them.
- 2026-12-10 — Restoring a backup gives the tournament and players new ids, so it never overwrites the original on the same device.
- 2026-12-10 — The Excel library is now in the app (import and results file), so the offline download is ~960 KB. It must be cached for offline use anyway.
- 2026-12-10 — A player can be captain of only one team; already-chosen captains are greyed out in the list.
- 2026-12-10 — Published with GitHub Pages from `dev` (owner approved). Workflow `.github/workflows/pages.yml` uses the same plain clone as CI.
- 2026-12-18 — Drive photos load from `lh3.googleusercontent.com`: `drive.google.com/thumbnail` cannot be read by a web page even for shared files. Waits and retries on "too many requests".
- 2026-12-18 — Setup order is rules → players → teams → start, so captains can be picked from the player list (owner request). Importing again keeps players matched by name, with their captain role and photo.
