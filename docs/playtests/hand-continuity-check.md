# Prague hand continuity

B05–07, C04, E04, M08, V04 · Local built Chrome, December 12, 2026. Disposable generated games only. This rehearsal uses August setup, seed 42 and three players. It does not reproduce the campaign history of the retry.

## Reproduce the overlap

Use the scenario helpers in [playtest.ts](../../packages/game/src/playtest.ts) to start August with the first player's Allied Hospital Administrator. Reach actions, place that player in Prague, set safehouses in Washington and Prague and deal Havana, Cairo, Warsaw, Peking and Mild Paralysis in that order. For the seven-card variation insert Moscow and Prague before the Symptom. Check the world and deck piles with `validateStart`, then round-trip the save through `toSave` and `parseSave`. Import in Table & Turns, enter Full view and choose Assemble team. Repeat from Continue → Import a backup on the poster.

At `4870525a` the same Mild Paralysis button kept its seat, ID and face throughout. The fan closed while the board held the paid cards at their old coordinates for sequential flights. A capture during Cairo's flight showed Warsaw covering the retained Symptom. The pointer could still reach the Symptom under the visible City.

| Viewport | Initial Symptom center x | Waiting Warsaw x | Symptom x during Cairo before / after fix | Final Symptom x |
| --- | ---: | ---: | ---: | ---: |
| 1440×932 | 909 | 669 | 669 / 909 | 669 |
| 1728×1117 | 1091 | 803 | 803 / 1091 | 803 |

Frame samples before the fix showed the overlap at 370 and 373 ms respectively. Warsaw started moving at 718 and 720 ms. With the change, the imported game's last flight cleared at 1400 and 1429 ms respectively, then Mild Paralysis slid to center. These observations describe specific runs. No timer in the hand depends on them.

## Motion and interruption

- The board owns every paid face from its measured hand button, through the waiting row, to Player discard. The hand holds empty, inaccessible space until that seat's last departure lands. The authoritative count and available actions change immediately. The existing campaign layout moves the remaining keyed buttons into the smaller fan. No departing button or duplicate print remains in the hand.
- In Table & Turns at both sizes, pinned the second seat and sent the first seat's legal assembly through the debug API. With the teammate fan open, Mild Paralysis kept focus at x773 or x927 until Peking left, then settled at x535 or x641. Inspected the card and returned with Escape. Also checked the closed miniature stack.
- Imported into a local hosted game. One client claimed the first seat and approved the other for the second. At 1440 the host paid while the 1728 guest focused the expanded Symptom. The guest held x914 until the last flight landed, then x629 with focus intact. Swapped sizes after Undo and drove to Warsaw while still paying. The guest's own three cards stayed put throughout.
- That drive adds Difficulty Breathing. Simply appending the hidden arrival had shifted Mild Paralysis halfway under Peking. Keeping the queued arrival out of the row held Mild Paralysis in place until all four departures finished. Both clients then saw the new Symptom arrive once. With Mild Paralysis artwork delayed by 1.7 seconds in a fresh debug load, its slot showed the title until the correct print arrived.
- Canceled after two selections in the seven-card hand and returned to Assemble with all seven. Paid four and kept Moscow, Prague and Mild Paralysis. Undo restored the full hand and focused Undo. Leaving during payment and resuming the saved game restored only the three retained cards with no replay. Escape from inspection returned to Mild Paralysis.
- Reduced motion settled directly. Restoring a checkpoint during Cairo canceled the queue. Seeking from the recorded result to step zero restored five cards without a flight. Restaging during Havana removed the old hand with no waiting faces, vacancies or flights left on the next table.
- At both sizes imported the PEARL Approach fixture for Gatehouse hatchway `p-h1`. Paid Novosibirsk and Buenos Aires, selected the new tunnel while Buenos Aires was moving and revealed Shanghai to cross. Each discard flew once. Rome stayed at x987 or x1185 until both had gone. Five cards remained through the crossing and focus moved to Continue.

## Review corrections after `0ff9a352`

The first pass used the earliest vacancy for an arrival. Neon found two cases where that put a visible card in the wrong place. Reproduced both in built Table & Turns and checked the corrections there and through the poster's import controls. These cases use generated three-person games, with the same August setup as above.

- **Encoded Messages.** Put London first in a full first hand and Tokyo first in the second. Play the Event from the third hand. At 1440, Tokyo had landed on waiting London at x351 and swept across the hand to x987. At 1728 those positions were x421 and x1185. With the correction, the board still owns both flights. An incoming card waits outside the row until its flight starts. It then shares the space at the end of the retained cards. Tokyo landed at x995 and x1194 respectively, then settled at x987 and x1185. Also swapped using the Event in the first hand's second slot, including through the imported game's Event picker. With London alone in the first hand, Tokyo landed above London before sliding down into the cleared space.
- **Three rapid commands.** In the five-card Prague fixture insert Cover of Darkness just before Mild Paralysis. Give Warsaw three agents. Assemble, drive to Warsaw after about 150 ms, then play Cover of Darkness after another 115 ms. Previously the incoming Difficulty Breathing landed at the far left and crossed through Mild Paralysis. At both sizes the Symptoms now shared the last slot in order until Cover of Darkness landed, then slid together to the center. At 1440 their centers went from x939 and x999 to x609 and x729. At 1728 they went from x1127 and x1199 to x731 and x875.
- **Queued reveal.** Place Washington and Moscow between Peking and Mild Paralysis. Pay the four original City cards and choose a commercial flight to Washington while they leave. The old fan closed during team placement and Washington jumped back to its measured origin. At `b9b267af` the hand held through the reveal. A second review found that this also held unrelated hands and released too early on Undo.

## Reveal and miniature follow-up

Only the seat with a departing card holds its slots. [BoardMotion](../../apps/ui/src/lib/scene/boardMotion.svelte.ts) measures the kept card again when the queued reveal lifts. It keeps the original measurement if a later command has already removed the button.

- **Commercial flight and Undo.** In the imported game Washington slid from x775 to x549 or x930 to x659 during team placement. It lifted from and returned to (549, 839) or (659, 1006). Undo during the lift reversed to the same button in both Table & Turns and the imported game. Mild Paralysis stayed at x789 or x947 through the return. The imported game's Undo button kept focus.
- **Arrival before lift.** Keep only Washington after assembly, drive to a three-agent Warsaw to gain a Symptom, then fly to Washington. At 1440 the old reveal jumped from a 57 px button at x879 to a 118 px print at x909. Washington now lifts and returns at x609 with width 117 px, or x731 with width 140 px at 1728.
- **Other hands.** Hovering the second seat's Paris throughout the first seat's flight kept it raised at 168 or 202 px wide. Flying to Washington, giving Washington to an empty second hand and flying to London left the recipient's new card in its normal slot through the London reveal.
- **Closed teammate stack.** Repeated the three rapid commands with the viewer pinned to the second seat. The miniature fan now divides only the visible strip between overlapping cards. Mild Paralysis and Difficulty Breathing stayed in order at x585 and x592, then x525 and x543 at rest. At 1728 the centers were x702 and x711, then x630 and x651.
- **PEARL.** Repeated the hatchway and immediate crossing at both sizes. Each payment left once. Shanghai returned at x429 or x515 with no vacant slots left and Continue focused.

## Separate board finding

Undo during Havana reversed the current flight and restored the other cards immediately. Undo during the **second** flight exposed a separate sequencing issue on this base. Cairo disappeared while Havana returned from discard, then reappeared at its captured midpoint. The retained Symptom stayed in place and all five cards settled correctly. The board motion owner addressed the return order separately in `d2fd4b85`. This branch does not include that change.

Both sizes had zero document overflow. Passed `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (185 passed) and `bun run build`.
