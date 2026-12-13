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
- That drive adds Difficulty Breathing. Simply appending the hidden arrival had shifted Mild Paralysis halfway under Peking. Reusing a vacancy held it in place until all four departures finished. Both clients then saw the new Symptom arrive once. With Mild Paralysis artwork delayed by 1.7 seconds in a fresh debug load, its slot showed the title until the correct print arrived.
- Canceled after two selections in the seven-card hand and returned to Assemble with all seven. Paid four and kept Moscow, Prague and Mild Paralysis. Undo restored the full hand and focused Undo. Leaving during payment and resuming the saved game restored only the three retained cards with no replay. Escape from inspection returned to Mild Paralysis.
- Reduced motion settled directly. Restoring a checkpoint during Cairo canceled the queue. Seeking from the recorded result to step zero restored five cards without a flight. Restaging during Havana removed the old hand with no waiting faces, vacancies or flights left on the next table.
- At both sizes imported the PEARL Approach fixture for Gatehouse hatchway `p-h1`. Paid Novosibirsk and Buenos Aires, selected the new tunnel while Buenos Aires was moving and revealed Shanghai to cross. Each discard flew once. Rome stayed at x987 or x1185 until both had gone. Five cards remained through the crossing and focus moved to Continue.

## Separate board finding

Undo during Havana reversed the current flight and restored the other cards immediately. Undo during the **second** flight exposed a separate sequencing issue on this base. Cairo disappeared while Havana returned from discard, then reappeared at its captured midpoint. The retained Symptom stayed in place and all five cards settled correctly. Reported to the board motion owner for the return order in [BoardMotion](../../apps/ui/src/lib/scene/boardMotion.svelte.ts) and [cardMoves](../../apps/ui/src/lib/scene/cardMoves.ts).

Both sizes had zero document overflow. Passed `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (185 passed) and `bun run build`.
