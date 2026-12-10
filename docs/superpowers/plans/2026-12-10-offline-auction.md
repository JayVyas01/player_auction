# Offline Player Auction Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An installable, offline web app that lets a tournament organiser run an IPL-style assisted player auction in English, Hindi or Gujarati.

**Architecture:** Svelte 5 single-page app, no server. All auction logic lives in one pure module (`rules.ts`) that replays a log of steps; screens only build steps and render state. Data is stored on the device in IndexedDB; a second "big screen" window stays in sync through `BroadcastChannel`.

**Tech Stack:** Svelte 5, TypeScript, Vite, vite-plugin-pwa, Dexie 4, SheetJS (`xlsx` from `https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz` — not the stale npm package), Vitest, fake-indexeddb (tests only), @fontsource Noto Sans / Noto Sans Devanagari / Noto Sans Gujarati.

**Spec:** `docs/superpowers/specs/2026-12-08-offline-auction-design.md`

## Global Constraints

- Every user-facing string goes through `t()`; `en.json`, `hi.json`, `gu.json` always have identical keys.
- Money: whole numbers, Indian grouping (`1,00,000`), no currency symbol.
- No network calls except photo import.
- Photos stored at ≤ 400 px longest side, target ≤ ~100 KB.
- Minimal code: no CSS framework, no router library, no state library. Plain CSS variables in `src/app.css` + scoped Svelte styles.
- Look and feel (builder's call, approved via Task 6 mockups): base font 18px, tap targets ≥ 48px, one primary action per screen, generous spacing.
- One feature branch per PR, PR into `dev`, merge after CI passes. `PROGRESS.md` updated in every PR.
- Results-file column headers use the app's current language.

## Review Focus

1. **Hindi/Gujarati in a CSV opened in Excel** → must not show garbage. Export CSV with a UTF-8 BOM. Test in Task 13.
2. **Team names that are invalid or clash as Excel sheet names** (over 31 chars, contain `/ \ ? * [ ] :`, two teams with the same first 31 chars) → workbook still builds, sheet names cleaned and de-duplicated. Test in Task 13.
3. **Amounts typed as `1,00,000`, `2000.0`, ` 500 `, or in Devanagari/Gujarati digits (`२०००`, `૨૦૦૦`)** → read as whole numbers; junk is refused, not read as 0. Test in Task 2 (`parseAmount`).
4. **Sorting by a column with mixed numbers, text and blanks** (e.g. grade `A`, `B`, ``; age `9`, `10`) → numbers sort as numbers, blanks last. Test in Task 4.
5. **Auction screen open in two tabs, both writing** → the second write is refused with a "reload" message instead of silently overwriting the log. Test in Task 5 (`saveLog` revision check).

---

## File Structure

```
index.html  vite.config.ts  svelte.config.js  tsconfig.json  package.json
PROGRESS.md
.github/workflows/ci.yml
public/icons/                     app icons for install
src/
  main.ts                         mounts App
  App.svelte                      hash router + header (language switch)
  app.css                         design tokens and base styles
  lib/
    types.ts                      shared types
    rules.ts                      auction rules: apply / replay / append / undo / editSale
    order.ts                      buildQueue
    format.ts                     money, parseAmount
    i18n.svelte.ts                lang state, t()
    locales/en.json hi.json gu.json
    db.ts                         Dexie tables + revision-checked saveLog
    session.svelte.ts             open tournament: reactive state + actions + broadcast
    importer.ts                   readSheet, mapRows
    photos.ts                     driveFileId, photoUrl, fitSize, compress, fetchPhoto
    exporter.ts                   resultsWorkbook, resultsCsv, sheetName
    backup.ts                     toBackup, fromBackup
    share.ts                      shareOrDownload
  ui/                             Button, Field, Card, Avatar, Modal, Stepper
  screens/
    Home.svelte  Setup.svelte  Players.svelte  Auction.svelte  BigScreen.svelte  Results.svelte
tests/
  format.test.ts  i18n.test.ts  rules.test.ts  order.test.ts  db.test.ts
  importer.test.ts  photos.test.ts  exporter.test.ts  backup.test.ts
```

Routes (hash): `#/`, `#/t/:id/setup`, `#/t/:id/players`, `#/t/:id/auction`, `#/t/:id/screen`, `#/t/:id/results`.

## PR map

| PR | Branch | Tasks |
|---|---|---|
| 1 | `feat/skeleton` | 1–2 |
| 2 | `feat/rules` | 3–4 |
| 3 | `feat/setup` | 5–7 |
| 4 | `feat/players` | 8–11 |
| 5 | `feat/auction` | 12 |
| 6 | `feat/results` | 13–14 |
| 7 | `feat/polish` | 15 |

Each PR: push branch, `gh pr create --base dev`, wait for CI green, `gh pr merge --squash`, then start the next branch from updated `dev`. The design doc branch (`docs/offline-auction-design`) goes in as PR 0 with this plan.

---

### Task 1: Project skeleton, install/offline, CI, progress file

**Files:**
- Create: everything at repo root listed above, `src/main.ts`, `src/App.svelte`, `src/app.css`, `src/screens/Home.svelte` (placeholder), `public/icons/*`, `.github/workflows/ci.yml`, `PROGRESS.md`

**Interfaces:**
- Produces: npm scripts `dev`, `build`, `preview`, `test` (`vitest run`), `check` (`svelte-check`).

- [ ] **Step 1:** `npm create vite@latest . -- --template svelte-ts`, then `npm i dexie https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz @fontsource/noto-sans @fontsource/noto-sans-devanagari @fontsource/noto-sans-gujarati` and `npm i -D vitest vite-plugin-pwa fake-indexeddb svelte-check`. Delete the template's demo counter.
- [ ] **Step 2:** Configure `VitePWA({ registerType: 'autoUpdate', manifest: { name: 'Player Auction', short_name: 'Auction', display: 'standalone', theme_color, icons: 192 + 512 }, workbox: { globPatterns: ['**/*.{js,css,html,woff2,png,svg}'] } })`. Set `base: './'` so it works on any static host path.
- [ ] **Step 3:** `App.svelte`: read `location.hash`, match the six routes, render the screen with `id` prop; listen to `hashchange`. Unknown route → Home.
- [ ] **Step 4:** `app.css`: CSS variables for colours, radius, spacing, font stack `'Noto Sans', 'Noto Sans Devanagari', 'Noto Sans Gujarati', sans-serif`; import the three fontsource packages in `main.ts`. Final values come from Task 6.
- [ ] **Step 5:** `ci.yml`: on push/PR to `dev` and `main`: `npm ci && npm run check && npm test && npm run build` on Node 22.
- [ ] **Step 6:** `PROGRESS.md`: sections *Done*, *In progress*, *Next*, *Decisions* (one line each, dated). Record Task 1.
- [ ] **Step 7:** Verify: `npm run build && npm run preview`, open in the browser pane, confirm the install prompt is offered (manifest valid in DevTools Application panel), go offline, reload → app still loads.
- [ ] **Step 8:** Commit `chore: project skeleton with offline install and CI`.

### Task 2: Languages and number formatting

**Files:**
- Create: `src/lib/i18n.svelte.ts`, `src/lib/locales/{en,hi,gu}.json`, `src/lib/format.ts`
- Modify: `src/App.svelte` (language switch in header)
- Test: `tests/i18n.test.ts`, `tests/format.test.ts`

**Interfaces:**
- Produces: `type Lang = 'en' | 'hi' | 'gu'`; `i18n.lang` (rune state, persisted to `localStorage['lang']`, default `'en'`); `t(key: string, params?: Record<string, string | number>): string` — replaces `{name}` placeholders, falls back to English, then to the key. `money(n: number): string`; `parseAmount(s: string | number): number | null`.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/format.test.ts
test('money uses Indian grouping', () => {
  expect(money(100000)).toBe('1,00,000');
  expect(money(0)).toBe('0');
});
test('parseAmount reads common inputs', () => {
  expect(parseAmount('1,00,000')).toBe(100000);
  expect(parseAmount(' 500 ')).toBe(500);
  expect(parseAmount('2000.0')).toBe(2000);
  expect(parseAmount('२०००')).toBe(2000);
  expect(parseAmount('૨૦૦૦')).toBe(2000);
  expect(parseAmount(2000)).toBe(2000);
});
test('parseAmount refuses junk', () => {
  for (const s of ['', 'abc', '-5', '12.5', '1e3']) expect(parseAmount(s)).toBeNull();
});

// tests/i18n.test.ts
test('all locales have the same keys as English', () => {
  const keys = (o: object) => Object.keys(o).sort();
  expect(keys(hi)).toEqual(keys(en));
  expect(keys(gu)).toEqual(keys(en));
});
test('t fills params and falls back to English', () => { /* set lang 'hi', key missing in hi → en text */ });
```

- [ ] **Step 2:** `npx vitest run tests/format.test.ts tests/i18n.test.ts` → FAIL (modules missing).
- [ ] **Step 3:** Implement. `money` = `new Intl.NumberFormat('en-IN').format`. `parseAmount`: map Devanagari `०-९` and Gujarati `૦-૯` to ASCII, strip spaces and commas, accept `/^\d+(\.0+)?$/`, else `null`. Locales start with header/home keys; flat dotted keys (`home.newTournament`). Hindi and Gujarati text written by the builder, reviewed in Task 15.
- [ ] **Step 4:** Run tests → PASS.
- [ ] **Step 5:** Commit `feat: languages and amount formatting`. Update `PROGRESS.md`, open PR 1, merge into `dev`.

### Task 3: Auction rules

**Files:**
- Create: `src/lib/types.ts`, `src/lib/rules.ts`
- Test: `tests/rules.test.ts`

**Interfaces:**
- Produces (`types.ts`):

```ts
export type Id = string;
export interface Rules { maxSquad: number; budget: number; basePrice: number; bidStep?: number; captainMode: 'upfront' | 'auction' }
export type OrderRule =
  | { kind: 'file' } | { kind: 'random' }
  | { kind: 'column'; column: string; dir: 'asc' | 'desc'; shuffleWithin: boolean };
export interface Team { id: Id; name: string; captainId?: Id; captainPrice: number }
export interface Tournament { id: Id; name: string; rules: Rules; order: OrderRule; columns: string[]; teams: Team[]; createdAt: number }
export interface Player { id: Id; tournamentId: Id; seq: number; name: string; basePrice?: number; photoUrl?: string; photo?: Blob; fields: Record<string, string> }
export type Step =
  | { t: 'start'; queue: Id[] } | { t: 'sold'; player: Id; team: Id; price: number }
  | { t: 'unsold'; player: Id } | { t: 'newRound'; queue: Id[] }
  | { t: 'addPlayer'; player: Id } | { t: 'end' };
export interface TeamState { players: { id: Id; price: number }[]; purse: number }
export interface AuctionState { started: boolean; ended: boolean; round: number; queue: Id[]; unsold: Id[]; teams: Record<Id, TeamState> }
export type RefusalCode = 'notStarted' | 'alreadyStarted' | 'ended' | 'notCurrent' | 'unknownTeam'
  | 'belowBase' | 'overPurse' | 'squadFull' | 'queueNotEmpty' | 'nothingUnsold' | 'notASale';
export interface Refusal { error: RefusalCode; index?: number }
```

- Produces (`rules.ts`), `players: Record<Id, Player>` everywhere:
  - `initialState(t: Tournament): AuctionState` — upfront captains already in their team at `captainPrice`, purse reduced.
  - `apply(t, players, s, step): AuctionState | Refusal` — never mutates `s`. Current player = `queue[0]`.
  - `replay(t, players, steps): { state: AuctionState; refusal?: Refusal }` — stops at first refusal, `refusal.index` = step index.
  - `append(t, players, steps, step): { steps: Step[]; state: AuctionState } | Refusal`
  - `undo(t, players, steps): { steps: Step[]; state: AuctionState }` — no-op on empty log.
  - `editSale(t, players, steps, index, team: Id, price: number): { steps; state } | Refusal` — `notASale` if `steps[index].t !== 'sold'`; replays whole log and returns the refusal if any later step breaks.
  - `isRefusal(x): x is Refusal`

Rule table (each line is one refusal check in `apply`):

| Step | Refused with |
|---|---|
| any but `start` before start | `notStarted` |
| `start` twice | `alreadyStarted` |
| anything after `end` | `ended` |
| `sold`/`unsold` for a player not `queue[0]` | `notCurrent` |
| `sold` team not in `t.teams` | `unknownTeam` |
| `sold` price < `player.basePrice ?? rules.basePrice` | `belowBase` |
| `sold` price > team purse (equal is allowed) | `overPurse` |
| `sold` when team has `maxSquad` players (captain counts) | `squadFull` |
| `newRound` while queue not empty | `queueNotEmpty` |
| `newRound` with no unsold players | `nothingUnsold` |

Effects: `sold` → shift queue, add to team, reduce purse, remove from `unsold`. `unsold` → shift queue, add to `unsold` if not there. `newRound` → `round+1`, `queue = step.queue`, `unsold = []`. `addPlayer` → push onto queue. `end` → `ended = true`. `bidStep` is never checked offline.

- [ ] **Step 1: Write the failing tests** — fixture: budget 10000, base 2000, maxSquad 3, upfront; team A (captain `c1`, price 0), team B (no captain); players `p1..p4` and `c1`, `p3.basePrice = 3000`; `S = [{t:'start', queue:['p1','p2','p3','p4']}]`.

```ts
test('upfront captain is in the team at no cost', () => {
  const s = initialState(T);
  expect(s.teams.A.players).toEqual([{ id: 'c1', price: 0 }]);
  expect(s.teams.A.purse).toBe(10000);
});
test('a team can spend its whole purse', () => {
  const r = append(T, P, S, { t: 'sold', player: 'p1', team: 'B', price: 10000 });
  expect(isRefusal(r) ? r : r.state.teams.B.purse).toBe(0);
});
test('one over purse is refused', () => {
  expect(append(T, P, S, sold('p1', 'B', 10001))).toEqual({ error: 'overPurse' });
});
test('below base price is refused, per-player base wins', () => {
  expect(append(T, P, S, sold('p1', 'B', 1999))).toEqual({ error: 'belowBase' });
  // advance to p3, then 2500 < 3000
});
test('full squad is refused (captain counts)', () => { /* A buys p1, p2 → p3 to A refused squadFull */ });
test('only the current player can be sold', () => {
  expect(append(T, P, S, sold('p2', 'B', 2000))).toEqual({ error: 'notCurrent' });
});
test('rounds: refused early, refused when nothing unsold, unsold player sold in round 2', () => {});
test('undo across a round boundary restores round 1 with its unsold list', () => {});
test('edit that breaks a later sale is refused and the log is unchanged', () => {
  // B buys p1 6000, p2 4000; editSale(index of p1, 'B', 7000) → { error: 'overPurse', index: 2 }
});
test('end blocks sales; undoing end allows them again', () => {});
test('added player joins the end of the queue', () => {});
test('replaying the log gives the same state as building it live', () => {});
```

- [ ] **Step 2:** `npx vitest run tests/rules.test.ts` → FAIL.
- [ ] **Step 3:** Implement `rules.ts` per the table (target ≤ 150 lines; `structuredClone` for the copy).
- [ ] **Step 4:** Run tests → PASS.
- [ ] **Step 5:** Commit `feat: auction rules with replayable log`.

### Task 4: Player order

**Files:**
- Create: `src/lib/order.ts`
- Test: `tests/order.test.ts`

**Interfaces:**
- Consumes: `Player`, `OrderRule`, `Id` from Task 3.
- Produces: `buildQueue(players: Player[], rule: OrderRule, rand: () => number = Math.random): Id[]` — caller passes the pool (excluding upfront captains, or the unsold players for a new round). File order = ascending `seq`.

- [ ] **Step 1: Write the failing tests**

```ts
test('file order follows seq', () => {});
test('random uses rand and keeps every player once', () => {});
test('column asc: numbers as numbers, blanks last', () => {
  // ages '10', '9', '', 'x' → ['9','10','x',''] by id
});
test('column desc keeps blanks last', () => {});
test('shuffleWithin shuffles inside each group only', () => {
  // grades A,A,B,B with a rand that reverses → A-group first, members reversed
});
```

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement (compare: both values numeric → numeric, else `localeCompare`; empty always last; Fisher–Yates with `rand`). **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: player order by file, random or column`. Update `PROGRESS.md`, open PR 2, merge.

### Task 5: Storage and session

**Files:**
- Create: `src/lib/db.ts`, `src/lib/session.svelte.ts`
- Test: `tests/db.test.ts` (uses `import 'fake-indexeddb/auto'`)

**Interfaces:**
- Consumes: types, `rules.ts`, `buildQueue`.
- Produces (`db.ts`): Dexie DB `'player-auction'` with tables `tournaments` (`id`), `players` (`id, tournamentId`), `logs` (`tournamentId` → `{ tournamentId, steps: Step[], rev: number }`). Functions: `listTournaments()`, `getTournament(id)`, `saveTournament(t)`, `deleteTournament(id)` (also its players and log), `getPlayers(tid): Promise<Player[]>`, `savePlayers(ps)`, `deletePlayer(id)`, `getLog(tid): Promise<{steps, rev}>` (empty → `{steps: [], rev: 0}`), `saveLog(tid, steps, rev): Promise<number>` — inside a transaction, throws `Error('stale')` if stored rev ≠ `rev`, else writes and returns `rev + 1`.
- Produces (`session.svelte.ts`): `openSession(id): Promise<Session>` where `Session` has reactive `t`, `players` (record), `steps`, `state`, and actions `act(step): Promise<Refusal | undefined>`, `undo()`, `editSale(i, team, price)`, `start()` (builds queue via `buildQueue` from non-captain players and `t.order`), `newRound()` (queue = `buildQueue` of the `state.unsold` players with the same `t.order`), `addPlayer(p)`. Every successful action calls `saveLog` then posts `'changed'` on `BroadcastChannel('auction-' + id)`; on `'changed'` it reloads the log. A `stale` error sets `session.stale = true` (UI shows "reload").

- [ ] **Step 1: Write the failing test**

```ts
test('saveLog refuses a stale revision', async () => {
  const r1 = await saveLog('t', [], 0);
  await expect(saveLog('t', [], 0)).rejects.toThrow('stale');
  expect(await saveLog('t', [], r1)).toBe(2);
});
test('deleteTournament removes its players and log', async () => {});
```

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement both files. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: on-device storage and auction session`.

### Task 6: Visual design approval (gate)

**Files:**
- Create: mockup page published as an artifact (not in the repo); final tokens go into `src/app.css`.

- [ ] **Step 1:** Make static mockups of Home, Setup step (teams), Auction, Big screen and Results at phone and laptop width, in English with one Hindi screen. Direction: confident sports-broadcast feel — deep navy and a warm accent, large player card, team table with purse bars, big SOLD/UNSOLD buttons.
- [ ] **Step 2:** Show the owner; **stop until approved**. Record the approval and chosen tokens in `PROGRESS.md` → *Decisions*.
- [ ] **Step 3:** Put approved colours, radii, spacing and shadows into `app.css`; build `src/ui/` components (Button primary/secondary/danger, Field, Card, Avatar with initials fallback, Modal, Stepper). Commit `feat: design tokens and base components`.

### Task 7: Home and Setup screens

**Files:**
- Create/modify: `src/screens/Home.svelte`, `src/screens/Setup.svelte`, locale files

**Interfaces:**
- Consumes: `db.ts`, `ui/*`, `t()`, `parseAmount`.

- [ ] **Step 1:** Home: tournament cards (name, teams count, status *Setting up / Live / Finished* from the log), "New tournament", "Restore from backup" (wired in Task 14), delete with confirm.
- [ ] **Step 2:** Setup stepper: (1) name + rules — budget, base price, max squad, bid step (optional), captain mode; (2) teams — add/rename/remove, captain chosen from players (enabled once players exist); (3) players → link to Players screen; (4) review + order rule (file / random / column + direction + shuffle within) + "Start auction". Every field saves on change. All inputs locked with a note once the log has `start`.
- [ ] **Step 3:** Validation messages via `t()`: budget and max squad > 0, base price ≤ budget, at least 2 teams, unique team names, every team has a captain when mode is upfront.
- [ ] **Step 4:** Verify in browser pane: create a tournament with 3 teams, reload mid-setup, values are kept; switch to हिन्दी, all visible text changes. Screenshot at phone and laptop width.
- [ ] **Step 5:** Commit `feat: home and tournament setup`. Update `PROGRESS.md`, open PR 3, merge.

### Task 8: Photo download spike (decision)

- [ ] **Step 1:** Ask the owner for one public Google Drive photo link (or make one). In the built app, from the browser console, try `fetch` on `https://drive.google.com/thumbnail?id=ID&sz=w800` and `https://lh3.googleusercontent.com/d/ID`; check the response is readable (no CORS error) and is an image.
- [ ] **Step 2:** Record the result in `PROGRESS.md` → *Decisions*. If neither works: add a Cloudflare Worker (≤ 20 lines) that fetches only Drive ids and returns the image with `Access-Control-Allow-Origin: *`, and set its URL in `photoUrl()`. Either way, Task 11 also gets "choose a folder of photos".

### Task 9: Import mapping

**Files:**
- Create: `src/lib/importer.ts`
- Test: `tests/importer.test.ts`

**Interfaces:**
- Produces: `readSheet(data: ArrayBuffer): { headers: string[]; rows: Record<string, string>[] }` (first sheet, all cells as trimmed strings, header row = first non-empty row); `interface Mapping { name: string; photo?: string; basePrice?: string; show: string[] }`; `mapRows(rows, mapping): { players: Omit<Player, 'id' | 'tournamentId' | 'photo'>[]; problems: { row: number; reason: 'noName' | 'badPrice' | 'duplicateName' }[] }`. `row` = spreadsheet row number (data index + 2). `fields` contains only `show` columns. `seq` = position.

- [ ] **Step 1: Write the failing tests**

```ts
test('reads CSV and XLSX the same', () => {});      // build both with XLSX.utils in the test
test('blank rows are skipped silently', () => {});
test('row without a name is a problem and not imported', () => {
  // → problems [{ row: 3, reason: 'noName' }]
});
test('bad base price is a problem, player still imported with default base', () => {});
test('duplicate names are imported and flagged', () => {});
test('only ticked columns end up in fields', () => {});
```

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement with `XLSX.read(data)` + `sheet_to_json({ header: 1, raw: false, defval: '' })`; prices via `parseAmount`. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: CSV and Excel import mapping`.

### Task 10: Photos

**Files:**
- Create: `src/lib/photos.ts`
- Test: `tests/photos.test.ts`

**Interfaces:**
- Produces: `driveFileId(url: string): string | null` (handles `/file/d/ID/…`, `open?id=ID`, `uc?id=ID…`); `photoUrl(link: string): string` (Drive link → URL chosen in Task 8; any other http(s) link unchanged); `fitSize(w, h, max = 400): { w; h }` (never enlarges); `compress(blob: Blob, max = 400, quality = 0.8): Promise<Blob>` (returns input unchanged if ≤ 100 KB and already within `max`; else `createImageBitmap` → canvas → `image/jpeg`); `fetchPhoto(link): Promise<Blob>` (throws on non-image response).

- [ ] **Step 1: Write the failing tests** — `driveFileId` for the three link shapes plus a non-Drive link (`null`); `fitSize(1200, 800)` → `{ w: 400, h: 267 }`, `fitSize(300, 200)` → unchanged, portrait case.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: photo link handling and compression`.

### Task 11: Players screen

**Files:**
- Create: `src/screens/Players.svelte`; locale keys

**Interfaces:**
- Consumes: `readSheet`, `mapRows`, `fetchPhoto`, `compress`, `db.ts`, `session.addPlayer` (after start).

- [ ] **Step 1:** Import flow in a modal: pick file → choose Name column (required) / Photo link / Base price from dropdowns of headers → tick columns to show (saved to `t.columns`) → preview first 5 rows + problems list → Import. Re-import replaces players only before the auction starts.
- [ ] **Step 2:** Photos: after import, download each photo (4 at a time) with a progress bar; failures listed with "Retry" and "Choose photo". "Choose a folder of photos" matches file name (without extension, case-insensitive) to player name.
- [ ] **Step 3:** Manual add/edit form showing exactly `t.columns` + name, base price, photo. Delete before start only. After start, "Add player" calls `session.addPlayer`.
- [ ] **Step 4:** Verify in browser pane with a 30-row CSV containing Hindi names, one blank row, one nameless row, 3 Drive links; check problems list, photo sizes in IndexedDB ≤ ~100 KB, offline reload shows photos.
- [ ] **Step 5:** Commit `feat: player import, manual entry and photos`. Update `PROGRESS.md`, open PR 4, merge.

### Task 12: Auction screen and big screen

**Files:**
- Create: `src/screens/Auction.svelte`, `src/screens/BigScreen.svelte`; locale keys incl. `refusal.<code>` for every `RefusalCode`

**Interfaces:**
- Consumes: `openSession`, `money`, `parseAmount`, `ui/*`.

- [ ] **Step 1:** Auction layout per approved mockup: player card (photo, name, `t.columns` values, base price, "Player n of m", round); team picker (large buttons, disabled with reason when squad full); price input (numeric keypad, base price prefilled); SOLD / UNSOLD; Undo last (shows what will be undone); team table (players count/max, purse, purse bar; tap a team to see its roster).
- [ ] **Step 2:** Refusals shown inline in the user's language from `refusal.<code>`; `session.stale` shows a full-width "Opened in another window — reload" bar.
- [ ] **Step 3:** Queue empty → panel: "Start round n+1 with k unsold players" or "End auction". "End auction" always available behind a confirm. Edit any earlier sale from the team roster (team + price) via `session.editSale`.
- [ ] **Step 4:** "Big screen" button opens `#/t/:id/screen` in a new window: read-only, large type, current player card + team table, last sale flash ("SOLD to Tigers · 6,000"). Updates on `BroadcastChannel`.
- [ ] **Step 5:** Verify in browser pane: run a full 12-player auction across 2 rounds with one undo, one edit, one refused overspend; close and reopen mid-auction → same player; big screen follows every action.
- [ ] **Step 6:** Commit `feat: auction screen and big screen`. Update `PROGRESS.md`, open PR 5, merge.

### Task 13: Results file and backup

**Files:**
- Create: `src/lib/exporter.ts`, `src/lib/backup.ts`
- Test: `tests/exporter.test.ts`, `tests/backup.test.ts`

**Interfaces:**
- Produces: `sheetName(name: string, taken: Set<string>): string` (strip `/ \ ? * [ ] :`, cut to 31 chars, add ` (2)`… while keeping ≤ 31, never empty); `resultsWorkbook(t, players, state, label: (key) => string): XLSX.WorkBook` — sheets *Summary* (team, captain, players, spent, purse left), one per team (player, price, `t.columns`), *Unsold*; `resultsCsv(t, players, state, label, teamId?: Id): string` — starts with `﻿`, columns team, player, price, `t.columns`. `toBackup(t, players, steps): Promise<string>` → JSON `{ v: 1, tournament, players (photo as data URL), steps }`; `fromBackup(json: string): Promise<{ t; players; steps }>` — new tournament id, throws `Error('badBackup')` on wrong shape or `v`.

- [ ] **Step 1: Write the failing tests**

```ts
test('summary totals match the state', () => {});
test('awkward team names still give valid unique sheet names', () => {
  const taken = new Set<string>();
  const a = sheetName('Royal Challengers / Super Kings Gandhinagar', taken);
  const b = sheetName('Royal Challengers / Super Kings Gandhinagar 2', taken);
  expect(a.length).toBeLessThanOrEqual(31);
  expect(a).not.toMatch(/[\/\\?*\[\]:]/);
  expect(b).not.toBe(a);
});
test('CSV starts with a BOM and keeps Hindi text and commas intact', () => {});
test('per-team CSV has only that team', () => {});
test('headers follow the label function', () => {});
test('backup round-trips tournament, players, photo bytes and log', async () => {});
test('restoring junk throws badBackup', async () => {});
```

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement with `XLSX.utils.aoa_to_sheet` / `sheet_to_csv`. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: results files and backup`.

### Task 14: Results screen, sharing, restore

**Files:**
- Create: `src/lib/share.ts`, `src/screens/Results.svelte`
- Modify: `src/screens/Home.svelte` (restore)

**Interfaces:**
- Produces: `shareOrDownload(blob: Blob, filename: string): Promise<void>` — `navigator.canShare({ files })` → `navigator.share`, else `<a download>`.

- [ ] **Step 1:** Results: team cards with squads and prices, Summary strip, buttons *Excel (all teams)*, *CSV (all)*, *CSV per team* (one button per team), *Print* (print stylesheet: one team per page), *Backup*. File names `<tournament>-results.xlsx`, `<tournament>-<team>.csv`.
- [ ] **Step 2:** Captain via auction mode: "Mark captain" on each roster player; saves `team.captainId`.
- [ ] **Step 3:** Home "Restore from backup": file pick → `fromBackup` → save → open it; `badBackup` shows a friendly message.
- [ ] **Step 4:** Verify: open the Excel and a per-team CSV with Hindi names in Excel/Numbers; share sheet appears in the phone-width preview where supported; backup → delete → restore → auction state identical.
- [ ] **Step 5:** Commit `feat: results screen, sharing and restore`. Update `PROGRESS.md`, open PR 6, merge.

### Task 15: Polish, translation review, deploy

- [ ] **Step 1:** Walk every screen in all three languages at phone, tablet and laptop width; fix overflow from longer Hindi/Gujarati strings.
- [ ] **Step 2:** List all Hindi and Gujarati strings in `PROGRESS.md` for the owner to check with a native speaker; apply corrections.
- [ ] **Step 3:** Lighthouse PWA + accessibility check; fix contrast and labels below 90.
- [ ] **Step 4:** Deploy: GitHub Pages workflow from `main` if the repo is public, otherwise Cloudflare Pages; record the URL in `README.md` and `PROGRESS.md`.
- [ ] **Step 5:** Full run: `npm run check && npm test && npm run build`, then one complete auction on the deployed URL in offline mode.
- [ ] **Step 6:** Commit `chore: polish and deploy`. Open PR 7, merge into `dev`; ask the owner before merging `dev` into `main`.
