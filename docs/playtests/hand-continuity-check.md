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

Undo during Havana reversed the current flight and restored the other cards immediately. Undo during the **second** flight exposed a separate sequencing issue on this base. Cairo disappeared while Havana returned from discard, then reappeared at its captured midpoint. The retained Symptom stayed in place and all five cards settled correctly. The lead integrated the separate return-order repair in `d2fd4b85` and verified it with 188 passing tests. The Prague measurements above predate that integration.

Both sizes had zero document overflow in the original Prague rehearsal. That run passed `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (185 passed) and `bun run build`.

## Recovered cards and consecutive returns after `cf9de0fc`

B05–07, C04, E04, E06. Built Table & Turns first, then the poster’s imported One screen and hosted tables. Fresh Chrome profiles, 1440×932 and 1728×1117. These are separate August rehearsals with seed 42, three players, the first Allied alias in Washington, Shop Owner there, no active restrictions and no liabilities on that alias. Validate the piles and round-trip the save as above. Positions below are card centers in CSS pixels, sampled on animation frames.

- **Spend before pickup.** Put Khartoum below Leopoldville on Player discard. Deal Johannesburg, Toronto, Paris, Moscow, London, Prague and Havana. Exchange the first two for Khartoum and immediately fly there. At 1440 the old hidden button put Khartoum at x669 on a retained card. The new hand reserves a noninteractive slot when the pickup starts. Khartoum arrived at x969 beside Havana at x849 and lifted there for discard. With just London retained, Khartoum and London were at x729 and x609, or x875 and x731 at 1728. With neither retained, the pickup centered at x803 at 1728. Undo during the payments canceled the queued flight and left Khartoum in hand.
- **Trade during a payment.** Give the first player London, Paris, Cairo, Moscow, Prague, Havana and Warsaw, the second Tokyo and Madrid, and the third New York and Encoded Messages. Exchange London and Tokyo and immediately take the commercial flight to Tokyo. Repeated before the pickup and during it. In One screen, Warsaw held x904 while Tokyo landed, waited and left at x995. At 1728 the two centers were x1085 and x1194. The six remaining cards closed after Tokyo left. The board measures the temporary slot again at lift.
- **Spend during a reveal.** From London, Cairo and Havana in hand, fly to London and build a safehouse while London is up. With the board clear of agents and cubes, London descended into the waiting payment at (549, 830) or (659, 994) in One screen, then flew to discard. With the original August board a Symptom joined the hand. At 1440 in Table & Turns London lifted at x549, descended to the moved payment at x489 and stayed there until departure. Undo on the clear board during descent returned the surviving card to x549 or x659.
- **Reverse twice.** Let both the exchange and the flight settle. Press Undo again while Khartoum is returning. With London retained at 1440, Toronto landed at (639, 882), 57 pixels wide. The first sample during Johannesburg’s lift was (639, 883), 56 pixels wide. Toronto slid to (649, 896), 37 pixels wide before the fan reopened. At 1728 Toronto held (767, 1057) and 68 pixels through the handoff, then slid to (779, 1073) and 44 pixels. Undo retained focus.
- **Reverse three times.** Start with the seven cards above. Take Leopoldville for Johannesburg and Toronto, then Khartoum for Paris and Leopoldville. Fly to Khartoum and undo all three actions in quick succession. Leopoldville followed the moving fan from x801 to x819 or x961 to x983 while the other cards returned. It lifted from there and all seven original cards settled in order.
- **Two clients.** Swapped the host and guest viewport sizes. In the guest’s closed stack at 1728 Khartoum landed at x639 beside London at x617, about 57 pixels wide. Repeated with keyboard focus on London. Returning the original hand moved that keyed button in the DOM. The guest’s fan stayed open and London kept focus through the two reversals. Enter inspected London and Escape returned there. Reduced motion at both sizes settled the exchange, flight and reversals with no sampled card flights.
- **Replacement and replay.** Replacing the game during a return restored the three-card London hand at rest at both sizes. Reopened the hosted recording from Replays. Stepping twice quickly sent Khartoum through x729 or x875. Stepped through both reversals at 1440 and sought to Start during the return at 1728. Start restored the three original cards at frame zero without a flight. Both layouts had zero document overflow.

All six project checks passed on the repair, including 190 tests. These observations cover the generated hands and recorded commands above. They do not extend the original Prague playthrough or cover end-of-game pile transfers.

## Repeat pickups after `abec45b1`

Neon found that the final hand could hide an earlier visit by the same card. Reproduced in built Table & Turns with the August setup above. Clear the board of agents and cubes except where specified. The hand now shows the visit in progress. A later pickup has no slot until its own flight begins. A card sharing a row keeps its place through departure, even when a neighbor leaves.

- **Recover Washington twice.** Remove the Washington safehouse. Deal Johannesburg, Toronto, Paris, Moscow and London. Take Washington from discard for the first two cards, build the safehouse, then immediately recover Washington for Paris and Moscow. At 1440 the first pickup used to land at the seat center (525, 839). With the correction it reached (939, 884) and lifted there. The second landed at (729, 839). At 1728 those centers were (1127, 1060) and (875, 1005). Used the three successive orders in One screen at both sizes. London and Washington remained.
- **Recover Tokyo twice.** Move Shop Owner to Tokyo. Make the Encoded Messages trade above, fly to Tokyo and recover it for Paris and Cairo. The first Tokyo used to vanish throughout London’s flight. In One screen it stayed at x998 or x1198 until it lifted for discard. Tokyo returned to the five-card hand. Replayed the three commands at 1440 and pressed Start during the exchange. All seven original cards returned without a flight.
- **Spend two neighbors.** Put Khartoum last after London, Paris, Havana, Moscow, Prague and Warsaw. Start the trade. While Tokyo is coming in, fly to Tokyo and immediately to Khartoum. Khartoum and Tokyo occupied adjacent spaces at x904 and x995 or x1085 and x1194. In a separate run, spent Khartoum during the fan’s return to normal size. Its rendered width went from 89.11 to 89.04 pixels on lift at 1440 and from 106.96 to 106.96 at 1728.
- **Hold the Symptom.** Add one cube to Khartoum and subtract it from supply. Use the three-card Shop Owner setup and immediately fly to Khartoum. Previously a blank slot at x669 separated London from Khartoum. In One screen London stayed beside Khartoum at x609 and x729 or x731 and x875. Only after Khartoum left did Mild Paralysis enter the row.
- **Reverse a shared slot.** Start with the five-card Washington setup. Take Washington for Johannesburg and Toronto, then take Toronto for Paris and Moscow. Undo both as Washington flies into the hand. At 1440 Washington turned back from (892, 706) above the slot at (939, 884). At 1728 it reversed near (1051, 790) above (1127, 1060). Both hands restored all five cards.
- **Request during arrival.** At a hosted table the first player exchanged London for the second player’s Cover of Darkness using Encoded Messages. A reduced-motion third player at 1728 requested the Event while it was still arriving for the 1440 host. The host received the request during flight. Its outline appeared on touchdown.

Both laptop sizes had zero document overflow. All six project checks passed with 190 tests.

## Spend while the fan is still moving after `4de7a2b4`

Neon found two more interruptions during the short interval after the hand stops sharing slots. Reproduced in built Table & Turns, then used the keyboard through the imported One screen orders at both sizes. Deal Havana, Toronto, Paris, Moscow and London in the clear Washington setup above. Exchange Havana and Toronto for Washington.

- **Undo and spend during pickup.** Queue a second exchange of Paris and Moscow for Toronto. Undo that exchange as Washington lifts and immediately build the safehouse. Before the fix, spending 30 ms after Undo froze Washington at x918 with a width of 75 pixels at 1440. The landing and lift now follow the expanding slot. With 30 ms between commands at 1440 and 80 ms at 1728, the sampled widths at the hand were 118 and 141 pixels. In One screen the card reached x853 and x1020 during the same interruption and continued to discard. Paris, Moscow and London remained.
- **Spend while the neighbors slide.** Instead of queuing the second exchange immediately, commit it 20 ms after Washington lifts. Moscow used to wait at x753 on top of London at x729. In both modes Moscow now slid to x609 or x731 while London reached x729 or x875. Repeat with Khartoum replacing London and commit a commercial flight to Khartoum during the pickup. Khartoum slid to x729 or x875 and lifted beside Washington at x849 or x1019.
- **Reverse again.** Rechecked the short Khartoum double Undo in Table & Turns. A stationary return held x729 or x875 through Toronto and Johannesburg. Also repeated the London reveal into payment, the second Tokyo recovery, replacement during a slide and reduced motion at 1728. The replacement left no flights or vacancies. The reduced exchange, Undo and safehouse left the correct three cards with no sampled flights.

All six checks passed with 190 tests. No document overflow at either size.

## Integrated Shop Owner return

B05–07, C04, E04, E06. I ran a second variation on the combined branch through `dc29db9d`. The earlier authors' test counts and exclusions above describe their separate worktrees. The combined build passed 195 tests and included the rollback work through `d2fd4b85`.

I used two players in January and gave Agent 2 the Washington Shop Owner exchange with Johannesburg, Toronto and London in hand. Khartoum sat below Leopoldville in the discard. Exchange the first two for Khartoum, fly there, let each action settle and then press Undo twice, with a requested 143 ms between presses. The four commands also verified in a disposable recording.

In Table & Turns and One screen, Khartoum returned from flight, waited in place and left from there. Its rectangle stayed at left 671, top 757, width 117 at 1440×932 and 805, 908, 140 at 1728×1117 during the other two returns. In the first sample with Johannesburg in flight and Toronto visible, Toronto was 56 or 68 px wide at x 611 or 733. On the next frame those widths were 56 and 67. Toronto finished 116 or 139 px wide. London stayed visible. Focus remained on Undo and there was no document overflow. This repetition covered the active hand locally.

## Undo while a kept card is still rising

Built Table & Turns and One screen with `1b594179` through `2f638e8f` and the return correction. Take the January seed 42 two-person active hand Johannesburg, Toronto, Novosibirsk and Algiers. Choose Commercial flight → Toronto. Leave focus on Spend 1 action, hover Toronto in the hand, press Enter, move off the fan and click Undo before the card comes back. Compare the last visible `data-showing` rectangle with the corresponding `data-hand-card` slot. Sampled CSS pixels from the upper left, rounded.

| Window | Last old rectangle (x, y, width) | One screen, early Undo | Settled slot |
| --- | --- | --- | --- |
| 1440×932 | 525, 675, 168 | 551, 757, 117 | 551, 758, 117 |
| 1728×1117 | 630, 809, 202 | 661, 908, 140 | 661, 908, 140 |

At the early clicks the card was still rising at y559 or y595. Repeated Undo during the reading hold in both modes. No jump to the old hover slot, and no page overflow. The moving origin now converges on the measured home from the progress at reversal. The normal descent and quiet restoration paths are unchanged. This measurement covers a change of size and position from hover, without a second person changing the hand at the same instant.

## Early reversal after Share intel

On `a892e441`, start the same January layout but swap Johannesburg with Washington in the deck. Give Washington to Agent 1. Immediately choose Commercial flight and Toronto, and confirm while Washington is moving. Use Undo in the first few frames after Toronto lifts. For repeatability in a disposable browser I activated the actual choice buttons during the transfer, used Enter on Spend 1 action and invoked the Undo button on the second or third sampled frame of `data-showing`. These timings intentionally put pressure on the join.

The still-rising motion could run beyond the old slot as the rest of the fan closed. At 1440×932 Toronto's left edge went 551 → 628 → 491. At 1728×1117 it went 661 → 740 → 589. The old measurement at landing alone missed both reversals.

After bounding the position of the source and keeping a reversed lift on the ascent side of the reading pose, Table & Turns and One screen at both sizes went from 551 to 491 and 661 to 589 without passing the old origin on the right in any sampled frame. The final CSS widths were 116 and 139. In One screen at 1728 I sampled x=661, 660, 659, 658, then 659, 661, 657, 638, 620, 605, 594 and 589 as the card lifted, braked and came home. This check measured the handoff on a local table. It does not time a remote Undo.
