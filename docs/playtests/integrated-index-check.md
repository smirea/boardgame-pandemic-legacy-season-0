# Seven indexes after integration

December 12, 2026 · `1c26c47` · A04, A05, A08, D07, V02 · Campaign spoilers

**No collection omissions found.** The [census](census-check.md#reconciliation-after-the-collection-audit) still holds. Two accessibility gaps remain on this revision. Both reproduced at **1440×932 and 1728×1117** and went to the lead.

## Findings to recheck

1. **Cards and Decks omit Operations clue descriptions.** Enlarge 82 in Cards or draw 80 at Operations 32/42 in Decks. The scan is visible but the copy ends at the filing instruction. Cards search finds “Operations 80” and misses “floor plan”. All five [July additions](clue-check.md) are absent from Cards inspection. [inspectionCopy](../../apps/ui/src/lib/cards/catalog.ts) returns the archive text. [Field Files → Intelligence](../../apps/ui/src/lib/files/documents.ts) already uses [intelligencePrint](../../apps/ui/src/lib/story/reading.ts).
   In Story & Sound, Chrome’s accessibility tree included the weather map, sketch, blank and receipt stamp, floor plan and torn blueprint on Operations 77–80 and 82 respectively. Turning each over left only the Operations number on the card. On 80, Read print preserved the back and Show front restored the plan. Both faces of all three Legacy dividers named the exposed text on Read print, including the sealed end without a warning.
2. **Keyboard retry loses focus.** Press Enter on the controls below. Content recovers in place, but removing the focused button leaves focus on `body`.
   - **On failure and success** · Retry loading for the car in Pieces or the map in Renderer. For Door 47, open the failed print and Tab three times from Enlarge to Retry print. With the Riviera bank blocked, use Retry score & effects in Story or Retry sound in the [mixer](../../apps/ui/src/lib/audio/AudioMixer.svelte). Both use [retryRecordings](../../apps/ui/src/lib/audio/soundscape.svelte.ts). In each continued failure, one Tab reaches the replacement button.
   - **On success** · [StoryArt](../../apps/ui/src/lib/story/StoryArt.svelte) removes Retry portrait for Coop and Retry card for both 00-01 (Show card with `ff910e2efc70-24` blocked) and the debrief index. On 00-01 a failed retry kept focus. On the recovered sheet, Tab reaches Close.

## Default inventory and controls

I compared the rendered groups with the production sources before filtering. For the long collections I scrolled items into view and checked the element at each center. The sampled pages had zero document overflow. I used browser input for keyboard paths and also activated controls from the console for collection sweeps.

| Workbench | Observed at both sizes |
| --- | --- |
| [Cards](../../apps/ui/src/lib/cards/catalog.ts) | All 386 IDs in order across 15 groups. Turned 378 and returned them. Four references and four spare cells disabled turning. Apply all named all eight reference changes. Reset restored unmarked Atlanta. The 313 originals account for 618 sides on 508 scan paths. |
| [Decks](../../apps/ui/src/routes/debug/decks/+page.svelte) | Matched all 476 positions in order. October, three players, seed 42 gives six lists of 59, 39, 39, 12, 7 and 17 alongside 303 positions in nine physical decks. Drew one and reset each pile. Leave one → Right exhausted Player at 59/59 and disabled Draw. Lobby kept five Events and 134 Legacy cards alongside four empty lists. |
| [Pieces](pieces-check.md) | Matched 50 variant labels, 9 + 21 token faces, 48 cities and 277 print labels with quantities in 56 groups (564 records, 614 units). All 12 marker variants reachable. Changed Pink Roadster’s driver to green. |
| [Wardrobe](../design/directives/006-fitting-room.md) | Jack initially had nine shelves. Compared every operative’s shelf IDs with `fitsPerson`. Seven × 81 and five × 82 cover all 120 items, excluding Day suit. Compare showed 200 hat combinations for Jack and 204 outfit combinations across the cast. Helen returned Fedora and took French twist. |
| [Travel](travel-check.md) | All 12 booklet rows × seven awards and 48 stamp labels matched. Two seats, Simone, Paris, reduced motion. Repeat gave no entry, Arrival cleared quietly, Region gave three prints and Passport gave Monte Carlo plus five. Enter on Continue returned to Play Passport. |
| [Symbology](../../apps/ui/src/routes/debug/symbology/+page.svelte) | Matched 29 symbol IDs in four groups, 46 glyph names and 27 rule letters. Pinned Allied and dismissed with Escape. Field Files had 113 populated manual entries including those 27 rules. Opened page 16, BB with Enter and read the one-sticker limit and exhausted supply clause. |
| [Renderer](../../apps/ui/src/routes/debug/renderer/frames.ts) | All 16 replay choices plus Free play. Reduced motion, Burst and Restart reached each source frame count and returned to zero. Travel Next and Undo went 0 → 1 → 0. In Free play picked green, focused Washington, pressed Left and Enter for Atlanta, then Z for Washington. Draw and Z went 48 → 47 → 48. |

## Interrupted loads

I blocked the named requests before navigation, restored them and used the in-page controls. The document time origin stayed unchanged through recovery.

- [Print](print-recovery.md) · In Cards I blocked `world-map-base`, `event-a-holdover-from-the-war` and `ff910e2efc70-24` together. Enlarged 00-01. Retry kept focus through continued failure and partial recovery. Restoring map and scan, then Event, took gallery canvases 44 → 188 → 189. All three scans reached 725px natural width. Focus moved to Show back. F revealed the briefing. Atlanta retained Here. In Decks I blocked **only the Event artwork**. The held Event stayed at **29/59**. Retry restored 265 → 267 thumbnails and focused Close.
- [Desk](desk-recovery.md) · Blocked `vehicle-car` and the `741da7f6009d8841` scan together. Door 47 recovered at 219px in both places. The tray returned with 29 tokens still hidden after Hide all and one reveal. Waiting on offscreen lazy images timed out. Explicit eager loading let all 277 decode in Chrome. Renderer recovered the map with Travel still at 0/2.
- [Portraits and travel](portrait-recovery.md) · With `face-marcel` missing, 42 canvases were marked on entry. Fitted Crew cut and Fedora, opened Compare and retried with the block still on. Restoring the face and pressing Enter cleared 244 markers and refocused the chosen pair. Blocking `book.*.webp` held one arrival. Retry travel art returned to Play Arrival.
- [Story](sound-check.md) · Recovered Coop’s cutout. Blocked the Riviera bank and 00-01 voice. Start score and Replay line exposed both failures. Retrying each restored Stop score, Stop voice and Coop at 30% music. With the [index scan](../game/records/debrief/index.md) blocked, searched `debrief/index`, pressed Enter and recovered the 1329×2000 image. Reopened from search. From Close, Tab then End reached the transcription’s actual scroll limit (3,033 / 3,640px respectively). The last line **Z-MAN 2020 [unreadable]** below Section 252 was inside the pane and hit-testable. Escape refocused search.

## Source boundaries and scope

Temporary `bun -e` probes resolved the two eager catalog globs against this checkout. Summing `count` from [1,242 records](../game/index.json) matched all 27 [totals](../game/census.json) and the same five publisher differences. All 821 media paths from 1,520 faces matched disk byte for byte through `/api/scans/`.

- [Catalog parity](../../scripts/lint-arch.ts) accepted 15 routes. Renaming Cards in the input string reported the missing entry and orphan slug. Unknown card and artwork IDs failed at lookup. All 104 artwork entries existed in the build.
- [Story inventory](../../apps/ui/src/routes/debug/story/readings.ts) resolved 221 story, 188 automatic and one decoy disposition, 223 lines and 94 named poses. `door/999`, `debrief/index` and D157 refused playback. In memory an unknown speaker, unknown pose and omitted pose each named 00-01. Restoring the line resolved Coop’s commanding pose.
- Compiled the Svelte modules in memory. Both [partitionCues and ingest](../../apps/ui/src/lib/session/cueSequencer.svelte.ts) rejected a valid reading followed by `missing`, `constructor` or `toString` by name against 55 bindings. No log line ran. The valid reading alone then produced line 1.

Ran `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (179 passed) and `bun run build`. Served the built server on loopback 38441. Used private T3 previews through a no-store 503 proxy on 38440 and disposable [BrowserHarness](../../scripts/interaction-harness.ts) profiles with cache disabled and URL blocking.

Neon XHigh independently reproduced both findings and the inventory counts. V02 stands. This covers the seven original indexes and sampled D07 recovery. No campaign or peer sessions. I did not repeat the [earlier storage checks](census-check.md#reproduce-in-the-built-app) on `1c26c47`. Save isolation and unseen gear remain unverified here, as do network and version recovery, exhaustive visual fit and motion, listening quality and screen-reader behavior.

## Integrated recheck

After `65935b4`, typed “floor plan” into Cards at both laptop sizes. Operations 80 and its clue appeared together. The search reads the front inspection copy. Neither the original nor the numbered back changed.

Blocked each asset in a separate run, focused the retry control and pressed Enter while it was still blocked. The car in Pieces, the base map in Renderer and Coop in Story all returned focus to Retry after failure. Allowed the resource and pressed Enter again. Models, Scenario and the recovered portrait held focus respectively. All four screens fit at both sizes. See [asset recovery](retry-focus-check.md) for inspection and [mixer retry](sound-check.md#retry-from-the-mixer) for audio.
