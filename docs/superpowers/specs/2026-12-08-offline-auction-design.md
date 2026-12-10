# Player Auction — Offline Auction Design (Phase 1)

Date: 2026-12-08 · Status: awaiting approval

## Intent

Tournament organisers run player auctions for their teams, IPL-style: bidding
happens out loud in a room, and someone has to track who went where, for how
much, and what each team has left. Today that is paper or a spreadsheet. This
app replaces it with something a non-technical organiser enjoys using.

Cricket first. Offline first. An online mode (team owners bid from their own
devices) follows as Phase 2 and is only outlined here.

## Goals

- Run a complete assisted auction on one device with no internet.
- Screens simple enough for a first-time, non-technical user; clean and
  attractive enough that they want to come back.
- English, Hindi and Gujarati.
- Players in by CSV/Excel or by hand; the organiser picks which columns show.
- Player photos from Google Drive links, compressed and kept on the device.
- Small codebase, small readable test suite aimed at edge cases.

## Non-goals (Phase 1)

- Accounts, login, payments.
- Team owners bidding from their own devices (Phase 2).
- Syncing one tournament across devices (backup/restore file instead).
- Sports other than cricket (nothing cricket-specific is hard-coded, though).

## Anti-goals

- Losing auction data mid-event (crash, closed lid, refresh).
- Any step that needs a manual, a developer, or an installer file.
- A sale that silently breaks a rule (overspent purse, overfull squad).
- Verbose code or a large test suite that nobody reads.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Installable web app, no server, data on the device | Free hosting, works on laptop/tablet/phone, auto-updates. Risk: browsers may block downloading Drive photos directly. |
| B | Desktop program with installer | Truly offline, no photo limits; but installer hurdle, no phones, and online mode would need a second app. |
| C | Cloud app with offline cache | Best online experience; offline becomes a hard sync problem — opposite of the priority. |

A was chosen by the owner. Python was requested "as much as possible"; after
discussion the owner left the choice to "what looks and works best". Call:
the offline app is TypeScript (browsers do not run Python); Python (FastAPI)
is used for the Phase 2 server, which only relays messages.

## Decisions made by the owner

- Offline first; online later, user picks either.
- Teams have a name and a captain. Captains are decided upfront by default;
  alternatively they come through the auction like any player.
- Tournament rules: max squad size, total budget per team, base price,
  bid step (used online; optional and not enforced offline).
- Player order: file order, random, or by any imported column (e.g. grade,
  type).
- Offline sale: admin enters team and final price; roster, player count and
  remaining purse update on screen.
- A team may spend its whole remaining purse on one player (no hold-back).
- After all players have come up, unsold players can be re-run for any number
  of rounds. The auction can be ended at any time.
- Progress file kept alongside development; PRs merge into `dev`.
- A CSV/Excel results file can be created to send to captains after the
  auction.

## Calls made by the builder (correct any of these)

- **Stack:** Svelte 5 + TypeScript + Vite; Dexie (IndexedDB) for storage;
  SheetJS for CSV/Excel; vite-plugin-pwa for install/offline; Vitest.
- **Undo / edit:** last step can be undone; any earlier sale can be corrected
  (team or price). A correction that would break a rule later in the auction
  is refused with the reason.
- **Blocked sales:** price below base price, price above remaining purse, or
  squad full → refused, with a plain-language reason in the user's language.
- **Upfront captain:** takes one squad slot, is removed from the auction pool,
  costs 0 unless the admin enters a price.
- **Captain via auction:** captains are ordinary players; the admin marks a
  captain from each team's roster afterwards.
- **Base price:** one tournament default; a mapped base-price column overrides
  it per player.
- **Column order:** ascending or descending, with an option to shuffle within
  each group. Re-run rounds use the same order rule on the unsold players.
- **Money:** whole numbers, no currency symbol by default (many local
  tournaments use points); Indian digit grouping (1,00,000).
- **Several tournaments** can live on one device.
- **Ending** the auction is a step like any other and can be undone.
- **Once the auction starts:** rules and teams are locked. A late player can
  still be added and joins the end of the queue.
- **Backup file:** one `.json` file holding the tournament, the log and the
  photos.

## How it works

### The rules module (the core)

One small module with no screen or storage code. The auction is a **log of
steps**; everything on screen is worked out by replaying the log.

```
steps:  start(queue) · sold(player, team, price) · unsold(player)
        · newRound(queue) · end
state:  current player, queue, round, per-team roster + purse, unsold list
```

- `apply(state, step)` returns the new state or a refusal reason.
- Undo = drop the last step and replay. Edit = change one step and replay;
  if replay hits a refusal, the edit is rejected.
- Random order is decided once and stored in the `start`/`newRound` step, so
  replay always gives the same result.
- Every step is written to the device immediately; reopening the app replays
  the log and lands on the same player.

Phase 2 reuses this module unchanged.

### Data kept on the device

- **Tournament:** name, rules, order setting, list of displayed columns.
- **Team:** name, captain (player reference), captain price.
- **Player:** name, photo (compressed image), optional base price, and the
  imported columns as free-form key/value.
- **Log:** the ordered steps above.

### Screens

1. **Home** — list of tournaments, "New tournament", "Restore from backup",
   language switch.
2. **Setup** — four short steps: rules → teams → players → review. Can be
   left and resumed.
3. **Players** — import file or add by hand; edit; photo status.
4. **Auction** — current player (photo + chosen columns), team picker, price,
   SOLD / UNSOLD / Undo; team table with players and purse; progress;
   End auction.
5. **Big screen** — read-only second window for a projector, same laptop,
   updates live. No controls, large type.
6. **Teams / Results** — squads with prices; export (below); printable sheet;
   backup.

### Results file for captains

Requested by the owner: once the auction ends (or any time after it starts),
the organiser can create a results file to send to captains.

- **One file** (owner's decision, 2026-12-10): every player in one table,
  sorted by team in the order teams were set up; within a team the captain
  first, then by price, highest first. Unsold players come last under
  "Unsold". Columns: team, player, price, then the displayed columns.
- The organiser picks **Excel or CSV** for that same file; there are no
  per-team files.
- Column headers use the app's current language.
- Builder's call: on phones and tablets a **Share** button hands the file
  straight to WhatsApp / email where the device supports it; elsewhere it
  downloads. The app itself never sends anything.
- The Results screen shows the **top 10 buys** (player, team, price) above
  the team squads.

Visual direction, mockups and exact layout are the builder's to propose; the
owner approves mockups before screens are built.

### Import

Pick a CSV/XLSX file → see its column headers → say which column is the
**name** (required), and optionally which are **photo link** and **base
price** → tick the columns to show in the app. Only ticked columns appear
anywhere in the UI. Blank rows are skipped; rows without a name are listed as
problems, not silently dropped. Manual entry uses the same chosen columns.

### Photos

At import (needs internet, the only step that does): fetch each Drive link,
check its size, shrink to at most ~400 px and re-encode so it lands around
100 KB or less, store it on the device. Failures are listed with a retry
button; a player without a photo shows initials. A photo can also be added
from the device for any player.

**Open risk, first task of the build:** confirm a browser can download a
public Drive image directly. If not, add one tiny relay function used only
for photo import, plus "choose a folder of photos" matched by file name.

### Languages

One translation file each for English, Hindi, Gujarati; switchable at any
time; fonts for Devanagari and Gujarati bundled so they work offline. Player
data is shown as typed.

## Testing

Vitest, aimed at the rules module and import mapping only. Cases: purse
exactly spent, one over purse, squad full, below base price, undo across a
round boundary, edit that invalidates a later sale, re-run with no unsold
players, end mid-round, replay equals live state, import with blank/duplicate
/nameless rows. No UI test suite in Phase 1.

## Delivery

Feature branch per piece → PR → merge into `dev`. `PROGRESS.md` at the repo
root is updated in every PR.

1. Project skeleton: app shell, install/offline, language switch, CI, progress file
2. Rules module + tests
3. Storage, tournament setup, teams
4. Photo spike, then import + photos + manual entry
5. Auction screen + big screen
6. Results, export, backup/restore
7. Polish pass and translation review

## Phase 2 outline (not designed yet)

The organiser's device stays in charge of the rules. A small Python (FastAPI)
server relays messages between the organiser and team owners in a room: owners
see the current player and their own team, bid in steps, and a countdown
settles sold/unsold. Gets its own design before any work starts.

## Left to the builder

File layout, component breakdown, visual design system, exact wording of
messages, hosting (GitHub Pages if the repo is public, otherwise an equivalent
static host).
