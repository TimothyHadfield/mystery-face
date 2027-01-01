# Mystery Face: progress

## START HERE
2027-01-01, build 2027-01-01.1 (pwa 24): **shared kits swapped: `online.js` e980ca45, profile 2.5.2, fx 1.0.4** (nobody waits after the host's page reloads right after a friend's move; leaving takes at most about 3 s). "Connection problem:" is shown once, a join that was cancelled says nothing (`r.left`). Every import now carries a `?v=`: the same file has the same tag everywhere (else it loads twice, with its own decks and memory); `manager-data/briefs/kit-bump.mjs` raises them.
2026-12-30, build 2026-12-30.1: **both scores show at the top on a phone** (new-user test: cut to "Player 1 0..."). `#topInfo .score` drops the second player to a line below when there's no room; only a long name is shortened. `node tests/score-ui.mjs` (serves itself; failed on the old css). At 320 px the bar has only 8 px left for the score, so it still doesn't show there (needs a layout choice).
2026-12-16, build 2026-12-16.2: **things groups** (Tim: "non-character categories ... places, snacks, stores, cars"). 17 groups / 596 cards: Places (US national parks 37, World landmarks 43, Country flags 44), Food & Snacks (Candy 34, Chips & snacks 37, Foods 38, Fruits & veggies 37), Stores & Restaurants (Fast-food chains 34, Sit-down restaurants 23, Big stores 33, Grocery stores 24), Cars & Trucks (Sports cars 35, Trucks & SUVs 32, Everyday & classic cars 34), Animals (Wild animals 40, Dog breeds 39), Gadgets (Game consoles 32). Built by `tools/groups/things.py fetch|build` from `tools/groups/things.txt` (modes crop / fit / flag, `photo` = swap a logo lead picture for a photo in the article, per-item `file=` / `crop=`). `faces.js` THING_CATS + `allThings(board)`; app.js `wordsOf(board)`: an all-things board says card/cards/what, any person on it keeps face/faces/who. `kit.js` THING_LOOKS + thing tag questions. Test: `tests/things.test.mjs`.
2026-12-14, build 2026-12-14.1: **game log + challenge games** (_profile 2.0), one record per round. `js/kit.js` has LOG/details, `js/app.js` logSync/isChal (key = room code + round; opens when both are ready). The **Challenge switch is in the room lobby**: an online round is the only kind with a "you"; same-screen rounds are logged as played. In a challenge round taking a sent move back is off, and leaving (or never coming back to the room) is a loss; a room the host closes while you're in it isn't. Check: `node tests/challenge-ui.mjs <url>` (stand-in room, blocked from the internet on purpose; not tried on a real room). `pwa-check` 17/18 also before this change (cancelled image loads).
Read this file, then `CLAUDE.md`, then `docs/library-plan.md` (groups + deck format + smart sort), then `js/engine.js` (the rules). Last updated: 2026-11-24 (out-of-faces box + group Sort/View live, b7b4ff7).

## Goal right now
Big face library: 91 groups / ~4,240 faces, group browser, smart know/don't-know sorting. Live; waiting on Tim's feedback.

## Status
| Part | State |
|---|---|
| Rules engine (`js/engine.js`) | done, unit tests |
| Online with a friend | done, `tests/two-browsers.mjs --deck` passes |
| Same screen | done |
| "Don't know" phase | done (decks only; custom sets skip it) |
| Custom people + accounts | done; Google + email sign-in; sets saved per account |
| Face memory + deal | done; repeat fix 2026-11-10 (old faces before last game's) |
| Library (2026-11-10) | live: 7 first decks (now with fame, 41 faces re-centred) + 84 groups: sports 15, history/science/books 20, film/music/internet 21, characters/animated/games 28. `tools/groups/<family>.py/.txt` build them; `tools/deck-index.py` writes the index + checks (0 problems); then `tools/deck-credits.py` |
| Group browser | live: "+ Groups" by the Faces label; search at top (name matches first, then "Has someone by that name"); Broad / Specific sorted by "you know ~X%"; Add / Sort / Sort all |
| Smart sorter | live: threshold search on fame (~4 cards per 40 people), franchise = one unit (Harry Potter = 1 card); "Sort all" = every face (Tim, 2026-11-09) |
| Things groups (2026-12-16) | live: 17 groups / 596 cards in 6 thing categories (see START HERE); index now 108 decks / 4,840 cards |
| Tests | `node --test` 72/72 (2026-12-16); pwa-check 17/18 (known WebKit image noise) |
| Live | https://timothyhadfield.github.io/mystery-face/ @ 990eaae |

| End view (2026-12-09) | Tim: "don't have the finish sign cover up the pictures of the faces without letting them be able to go back and seeing everyone". Result card has "See the board": hides the card, shows every board undimmed (both on same screen; phone switch still works), the two mystery faces marked (own = star, the one hunted = warm ring), and a bottom bar "Game over · <result> · Show result" that brings the card back. Per round (`U.endView` key = kind:code/id:round). The question log button stays on the board view. `node tests/endview-ui.mjs [url]` (serve first; WebKit 393x659 + 1280x800, local + online); failed on the old live build, passes now |
| Fit pass 2026-11-27 | done 2026-11-28: names wrap to 2 lines (3 on laptop) when one would cut them; no board jump on redraw; hidden-face cover fixed; "Guess instead" in the question row; log Close stays on screen; 36 px buttons. `node tests/fit-ui.mjs [url]` (serve first; WebKit, 393x659 / 320x568 / 659x393 / 1280x800 / 1440x900, crowded 30-face board) |
| Out of faces (2026-11-24, b7b4ff7) | Tim: "sometimes when you're switching characters out it just stops letting you ... put a notification that says that it's ran out of characters left. you can either choose to start recylcing characters or remove them entirely ... just put sort and then you can choose smart or sort all. Make another button for each group that says view". Cause: Swap disabled at 0 spares, and spares all excluded (look-alike/marked) swapped nothing silently. Engine `dunno` now sets `s.stuck = {seat, idx, recycle}`; swap action takes `recycle` (clears that seat's marks, refills spares from pool) or `remove` (drops those faces, board keeps ≥2). App `stuckSheet` box: Keep them / Recycle / Remove. Groups list: Sort → Smart / Sort all; View → full-screen `#gview` face grid (deduped by name). Tests 67/67; headless WebKit flow (`scratchpad/mf/stuck.mjs`) 24→22 on Remove |
| Online fix (2026-11-19, 8130ef1 + 7b8d955) | Tim: "when I click start, my computer goes back to the main screen ... sometimes the pictures aren't synced". Cause (measured: old code reproduced it, new code doesn't): `G()` returned a SAVED same-screen game before the online room, so Start showed home / the old board. Now the online room wins; in a room with no table yet → "Loading the game…". online.js (same change in the kit `_online/online.js` 160b244; other games still have the old copy): failed Start → back to lobby + reason; failed host write → retry every 5 s; `snap.problem` (write/listener failure, cards not arriving after 6 s, offline) → red `#netbar`; room closed / removed → a box, not a toast. `two-browsers.mjs --deck` passes on live 7b8d955 |

## Authorized next steps
- (none open) Library expansion done 2026-11-10. Worktrees `C:/Users/timha/AppData/Local/Temp/claude/wt/mystery-face-*` merged; removal failed (lock), weekly sweep cleans them.

## Standing instructions (Tim's words)
- "remember the style of play is user 1 asks a question, user 2 answers, user 1 flips people, user 2 asks a question, and continue."
- "attatch the custome people with a user's account that they make. If the user makes a custome person without a name then also allow them to add their name in later if they need."
- "If the game randomly shows a character that the suer doesn't know, have a "doesn't know" phase before the game starts where the users both selecte any characters they don't know and the game gives new ones."
- (2026-11-09) Library: "a long list of very specific groups that you chane browse through and add to the main screen ... minimize the number of characters it shows the user as much as possible while still being good at predicting who that user knows ... sort the groups by how well that user knows the characters in that group ... Make sure there's a search bar at the top of the group selection." Full quote in `docs/library-plan.md`.
- (2026-11-09) "also allow the user to sort every single character from a specific group if they want to do that."

## Traps
- 2026-12-01: the first-visit card sits under the header with the page starting below it on phones, in the side margin on laptops (1280+). Test: `tests/overlap-ui.mjs <url>`.
- 2026-12-01: the first-visit coach card covered the header in the online lobby; `renderLobby` closes it.
- `renderGame` must never rebuild the ask dock while the same ask step is on screen (keeps `.dock.askdock`, data-k); `U.qDraft` restores typed text. `tests/two-browsers.mjs --deck` checks it; its default custom-set mode is stale.
- **2026-12-30: profile kit 2.4.2 + shared `online.js` a77165e1** (build 20; a winner who leaves a finished online game keeps their name): the phone's Back closes My stats and the Rules sheet (`openRules` in `js/app.js` hands its close to `Profile.backStep`), and My stats no longer lists the same average twice. `js/profile.js` and `css/profile.css` copied unchanged; friend-match parts stay off here.
- **2026-12-30: game-pwa kit 1.5.0** (build 17): the "New version" check no longer fires on a deploy that didn't happen. A newer server date is only a hint now; the live files must really differ (`js/pwa.js`, `sw.js`, `tools/pwa-check.mjs` copied unchanged).
- WebKit logs deck-image "access control checks" errors on reload (old too; pwa-check 17/18).
- `online.js` caches the signed-in user: the app drops the online instance when the account changes outside a room, and waits for `authStateReady`.
- online.js `start()` only works from the lobby, so rematches happen inside the engine (`again`).
- `turnTimeoutSec: 0`: no computer takes over an away seat.
- Safari can't encode WebP: photos fall back to JPEG (cap 14,000 data-URL chars each).
- Imports must use one URL per module (no `?v=` on local imports), or faces.js state splits in two.
- Assumed known/unknown marks are never stored: `sorter.js` derives them from real answers (`withAssumed`), memory format unchanged. Answers shared across groups by name key.
- sw.js precaches only `decks/index.json`; the app warms at most 400 images itself.
- Engine fill order: old faces at franchise caps 1/2/∞ before any recent face. Loosening this brings repeats back.
- Never commit a builder's `decks/index.json` / `credits.txt`; regenerate after merging.
- Test account: `claude-test-mysteryface@example.com` (email/password, th-board-games). Password in `.claude/test/` (gitignored).

## Decisions
- Friend rooms only; 2 seats; host waits for the friend before Start.
- Custom set online: host sends at most N people in the room options; deleted with the room.
- Same screen: the app answers "is that my face?" itself.
- Turn timer is advisory.
- Face memory: localStorage `mystery-face:memory` + account `_memory` doc; merge = union, unknown wins.
- Deal: unknown never dealt unless the board can't fill; ~70% known / ~30% unused; 1 per franchise, never one actor twice.
- Smart sort: units ranked by fame (franchise = one unit in character groups); stop at a gap of 3 people / 1 franchise or 6 cards; real answers beat assumptions; missing fame = deck order.
- Broad groups: "All <category>" per category + the old 7 decks. Added groups saved in settings (`added`); none saved = the old 7. Pool capped at 1500.
- Fame = 12-month English Wikipedia pageviews ranked within the group (spikes capped by the history builder; ~85 character values estimated, marked in tools/groups/characters.py output).
- Content: no minors, dictators, people known mainly for crimes/abuse (O.J., Tyson, Kanye, Diddy, Gaiman, etc. left out). Kept (flagged to Tim): Michael Jackson, Columbus, Marx, Ayn Rand, Marjorie Taylor Greene, Valorant/Apex "hero shooters" group (mostly estimated fame).
- Fit (2026-11-28): fitBoards scores each column count x name lines (face size x how much of the names shows; a cut name counts half); all names whole wins if faces stay >= 80% of the best size. Min face 46 px, 42 px on boards under 340 px. Last fit cached per board size + viewport and written into the HTML.
- Things (2026-12-16): fame = 12-month pageviews of the thing's article; card names are short ("Yellowstone", "Target"); gender 'x', kind place/food/store/car/animal/gadget. Thing pictures: free Commons photos only (GFDL-only and "Copyrighted free use" skipped as for people); logos never drawn; brands use a storefront or product photo. Home label "Faces", "Sort faces", lobby "N faces" and the rules sheet still say faces (left alone on purpose).
- Plain UI choices (Tim may change): "Guess instead" now sits right of Ask (was its own row) to give the board ~40 px; "+ Groups" link, "All <category>" names, Broad/Specific headings.

## NOT verified
- Things: online ask quick chips (THING_LOOKS) not seen on screen (unit test only); real two-browser online game with a things board. Weak thing pictures: Walmart (sign small), Whataburger/Domino's (sign more than store), Crumbl (a box), White Sands (visitor centre), popcorn (kernels), Grand Canyon fame low (park article, not the canyon's). Left out (no decent free picture): Kit Kat, Life Savers, Jelly Belly, Warheads, Whoppers, Papa John's, Little Caesars, Chuck E. Cheese, Buc-ee's, Meijer, Albertsons, Vons, Maverik, Harmons, Swig, Cabela's, Deseret Industries, Glacier Bay, Louvre Pyramid, Corn dog, Asparagus, Red kangaroo, Doberman, Tesla Roadster, Switch 2, Switch Lite, Lindt.
- End view: real two-browser online game (test fakes the room); sideways phone layout; online you see only your own board (the friend's flips never leave their phone). Labels "See the board" / "Show result" are plain picks for Tim.
- Fit pass: real iPhone; online two-browser game with the new ask row (fit-ui fakes the room in the page). Known limits: same screen at 320x568 with 30 faces scrolls the board 74 px; same screen sideways keeps 1 name line (names ~26% shown for 30+ letter names); names longer than ~25 letters end in "…" on phones (>= 45% shown).
- Out-of-faces box online (two browsers), View at laptop width, View after the dedupe fix (not re-screenshotted).
- Real iPhone (WebKit headless only), real finger swipe in the sorter, account sync of sorted faces signed in.
- Google sign-in popup.
- Weak pictures left: Wii Fit Trainer, Vegeta/Beavis slightly cut, Sauron small, dark Lumière/Smaug/Totoro/Chernabog, Teen Titans "WIKI" logo, Kurt Cobain blurry, some NFL helmets.
- Team names in sports `from` are as of late 2026.

## 2026-12-01
Turn timer restarted at full on a reload and could carry over from an abandoned game; its clock now lives in sessionStorage, keyed by game. `node tests/timer-browsers.mjs URL --deck` failed on the old code, passes now. `two-browsers.mjs --deck`: rematch + reload mid-game pass (its console-error line still fails on the known WebKit image noise).

## Rejected / parked
- (none yet)
