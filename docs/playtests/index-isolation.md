# Debug sections beside two saved campaigns

December 12, 2026 · `5d47d542` · A04 A05 A08 D07 F05 V04 · Campaign spoilers

**No saved campaign, recording or read receipt changed during the 15 workbenches at either laptop size.** The [census](census-check.md#reproduce-in-the-built-app) used seeded browser keys without a campaign database. The [integrated check](integrated-index-check.md) verified collection membership and recovery without a saved game. This pass adds populated stores, opposite receipts and a pending write. It also checks the current 56 cue bindings, up from 55.

## Reproduce the comparison

1. Serve the built app on a fresh loopback origin. I used the built Bun server bound to `127.0.0.1:62033` and [BrowserHarness](../../scripts/interaction-harness.ts) in a disposable Chrome profile. Use the same tab and origin throughout.
2. In Bun, take the world from `toSave(createMilestoneScenario("january-play", { playerCount: 2, seed: 42 }))`. With [the game exports](../../packages/game/src/index.ts), call `enterCity` for seat-1 by airlift in pack order for every South American city, then Washington. Create a game session and recording from this state. Record two accepted commands with `recordGameStep` and include the recording as `record` alongside the save. First mark `mouth-cigar-0` seen for p1, then drive p2 to Atlanta. Repeat from the same start with **p2** marking it seen instead. Give the recordings distinct IDs.
3. On Home use Continue → Import a backup → One screen. Save and leave the first campaign. Import and open the second. Inspect Agent 2 → Wardrobe shows **Cigar · New**. One screen uses the [first local viewer](../../apps/ui/src/lib/campaign/Booklets.svelte) for receipts, even in the second booklet. Press Escape twice to close the wardrobe and passport without focusing the item. **Keep the second campaign open** at `/#table`. Use the address bar to load `/debug` as a new document in that tab. This stages a pending save on page hide. Save and leave would clear the active session and remove that listener.
4. Compare all IndexedDB keys and JSON values in `season0-saves/{saves,summaries}` and `season0-replays/{records,games}` (two rows each), every local storage value and the session's active pointer, last-write time and pending backup. Check each section on entry, after use, after header Reset and after browser reload. I sampled at **1440×932** and **1728×1117**, including keyboard activation with focus placed directly on some controls.

The serialized rows stayed identical, including IDs, timestamps, both embedded recordings and both independent copies. Each replay had two steps, ending in Atlanta. [unseenGear](../../packages/game/src/wardrobe.ts) returned only Cigar for p2 in the first save and only Cigar for p1 in the second. Storage instrumentation saw no debug IndexedDB opens or transactions outside the measurement reads. Loads rewrote the audio key and some routes rewrote the seven [shared defaults](../../apps/ui/src/lib/storage.ts) with identical values. SvelteKit navigation history changed. No sampled document scrolled.

The unchanged local values apply to the interactions below. Neon XHigh separately verified two shared writes. Story's Mute updates `season0-audio:audio` through the [mixer settings](../../apps/ui/src/lib/audio/settings.svelte.ts). The Table & Turns Checkpoint button keeps a copy in memory, while the [console helper](../../apps/ui/src/lib/session/session.svelte.ts) `window.__season0.checkpoint(name)` writes `season0:checkpoints`. Neither changed the campaign stores or receipts.

## Interactions at both sizes

| Section | Initial collection and exercised state |
| --- | --- |
| Campaign | Empty Continue and Replays. Import the second backup again inside debug. In Agent 2's wardrobe, focus Bubblegum then press Right. Cigar lost New after the focus dwell. Enter fitted it. Save and leave produced a January replay inside the rehearsal. |
| Table & Turns | Import the same file, Checkpoint at step 2, go down to step 1 and Play from this step. Four actions remained. Fitting Cigar added p1 alongside p2 in the rehearsal. Restore returned to Atlanta with only p2's receipt. |
| Wardrobe and Travel Rewards | Jack had 94 tiles in nine trays. Fit Cigar with Enter, open Compare and return to the passport. Travel had 84 awards and 48 stamps. Select Cigar, reduced motion, Repeat then Region. São Paulo awarded Cigar, Lipstick kiss and Blue morpho. Enter returned focus to Play Region. |
| Cards and Decks | 386 tiles and 476 positions across 15 groups each. Search went from zero matches to Operations 80 for “floor plan”. F and Enlarge showed the numbered back. Escape dismissed it. Threat top → Leave one → Right reached Empty with Rome drawn and Draw disabled. Lobby showed four empty piles, five Events and 134 Legacy cards. |
| Pieces and Symbology | 50 variants, 30 security tokens and 277 print buttons. Hide all, reveal Keypad 1 and inspect the pink Roadster. 29 symbols, 46 glyphs and 27 rules. Enter pinned Checkpoint, Escape returned focus and the last rule explained exhausted stickers. |
| Renderer | 16 scenarios plus Free play. Opening advanced to 1/9. Free play Draw then Z went 48 → 47 → 48. Repeated Enter reached Restack and returned to 48. |
| Events and Field Files | 17 Events. Forecast showed Inspection only for Observer. Holder played it and reached the six-card look. Read only disabled all six assessment answers. Manual opened at the first index page. |
| Box and Infiltration | 51 archive entries with seven disabled boxes and 42 disabled pockets on the sealed desk. Crushed 0005 and Spent stickers exposed empty compartments. Four sites. PEARL Empty hand refused Door 2 for missing #6 + #5. Spent removed all 13 seals. Hatchway staged Gatehouse. |
| Passports and Story | Burned marked Allied burned and Neutral active. No issue removed the issued selector while the collection remained. Story listed 410 references and disabled D157. |

## Recovery and positive control

Block `*coop-cutout.webp*` with caching off and reload Story. Two portraits failed. Start with **Retry portrait in Cast & poses** (first in document order). Enter kept focus through another failure. Unblock and press Enter again. Focus moved to the recovered portrait. Rejoin remounted the scene, restoring its copy. Both decoded at 724px and no alert remained. Rejoin leaves the sidebar mounted, so reversing the order requires its own retry or waiting for automatic recovery.

In Chrome DevTools at 1440, I called the built card, art and cast lookups with `event/absent`, a missing Coop pose and an omitted pose. Errors named the card, illustration or pose and the pose errors included `legacy/00-01`. Airlift and commanding still resolved. From the Renderer module scope, [partitionCues](../../apps/ui/src/lib/session/cueSequencer.svelte.ts) rejected an absent cue after a valid reveal. A disposable LiveCueSequencer rejected `absent`, `constructor` and an omitted cue after a valid reading, logging zero lines each time. The reading alone logged one.

Chrome disconnected on an extra resize after both passes. Reopening the same profile retained all four stores and local values. Session storage started empty. Home → Continue reopened the second campaign with **Cigar · New** at both sizes. Only then did I focus it in live play. The badge cleared and the second recording gained a third step, `SEEN_GEAR` for p1. The first stayed at two. Home → Replays → End showed 3/3 and 2/2, both in Atlanta. Neon XHigh independently reproduced this result in the original tab with the pending backup and active pointer intact before reopening.

All six checks passed with `bun run` — `lint:ci`, `lint:design`, `lint:arch`, `typecheck`, `test` (185 passed) and `build`. Synthetic local play only. This does not cover concurrent tabs, peer recovery, every keyboard path or exhaustive motion and fit. No production or test changes.

## Concurrent rehearsal

At `d39a0ee6` left an imported One screen game open at the second Threat after Paris. In the same disposable profile opened Table & Turns in a second tab. Used Checkpoint at four-person Prologue, returned to play, ended actions, confirmed and drew one card. The second draw appeared. Used Staged → Restore and confirmed End actions had returned. Reset, closed just that tab and resumed the live game with its original one draw left.

Compared the first 64 bits of the SHA-256 hash of the JSON keys and values in each of the four stores before opening the tab, with both tabs open after restoring the checkpoint and after closing the tab. All matched. At 1440×932 there were 33 saves and 31 replay records. At 1728×1117 there were 42 and 34. Summary and game counts matched their respective stores. The debug document matched each viewport. These were synthetic local tables. This adds simultaneous Table coverage to the sequential sweep above. It did not open all sections concurrently or change audio preferences.
