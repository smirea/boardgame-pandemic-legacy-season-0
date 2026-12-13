# PEARL site offers · December 13, 2026

Full spoilers. B01, B03, E05, H04 and V04. Synthetic rehearsals from `dc29db9d`. No earned saves.

## What crosses the wire

The Office and Panel each send skip and one legal example to the owner. The Office carries the City discard pool. For the Panel, the game query uses the already projected face-up token IDs only when the viewer has the swap offer. A hatchway or mission with several prices carries one validated example, its public pool and a count. Each card pick asks the game for eligible next cards and the exact payable command in source order. At a hatchway, adding another City remains possible after reaching ten. The host still checks the submitted command. Coordinate the shared protocol version at integration. Saves and recorded commands are unchanged.

For the keypad preview, solve each remaining total from zero to ten at most once per hand position in one projection. Compare by card count, then total, then hand order. Retain all examples when the existing hover lists up to three, otherwise the first and an exact count. Nothing limits the available payments. Ordinary security matches and tunnel reveals still use the existing concrete offers.

## Measurements

Use the [Infiltration fixture](../../apps/ui/src/lib/debug/infiltration.ts), four seats, seed 42, PEARL Visit. For the Office move the first City from the Player deck to Player discard repeatedly with `removePlayerDeckCard` until there are 35. At the Laboratory append the first City from that deck to the active hand for eight City cards. The Panel starts with 19 face up. All three worlds passed `violations`. Measure UTF-8 bytes of JSON before compression with `viewFor(world, player, 60)` as in the session. Compare the original options and view modules against this branch. Count candidates entering `addIfLegal` separately from returned offers.

| Active seat | Options before → after | Options bytes before → after | Entire view bytes before → after |
| --- | ---: | ---: | ---: |
| Director’s Office | 596 → 2 | 173,347 → 1,087 | 339,173 → 166,913 |
| Access Panel | 172 → 2 | 46,723 → 457 | 209,939 → 163,673 |
| Laboratory | 526 → 7 | 203,576 → 2,623 | 366,629 → 165,676 |

- Candidates per projection fell from 596 to 2 for the Office and 172 to 2 for the Panel, including skip. The observing seat previously incurred both enumerations even though it received neither decision. Its view size stayed at 165,828 and 163,218 bytes respectively.
- In the Laboratory, two locked hatchways took 510 candidates to find 233 payments each. They now take two candidates. The mission fell from 56 to one. Eight security candidates still yield three reveals. The remaining order ends actions. The second seat’s observed actions fell from 525 to six and its view from 366,482 to 165,529 bytes. At zero actions the refusal check also examines a replenished hand. Hatchway candidates fell from 1,020 to four and mission candidates from 112 to two. The refusal remained “No actions left this turn”.

## Deterministic comparison

A disposable in-memory sweep covered 225 projections and 31,504 complete offers. Shorten the three pools above one item at a time down to empty, hiding tokens from the end. Approach every edge of all four sites from both ends with actions and with none. For more Laboratory hands concatenate deck and hand City IDs, start at every fifth position, and take eight at strides 42 through 46 modulo list length, skipping duplicate hands. These variations probe queries only.

The SHA-256 of successive JSON arrays of `offersFor`, `optionsFor`, corridors and unavailable reasons matched the original revision, `18a3ad27d4b0da68ab47763797cc10596fcc7b4c88c99d2d0fea4b0d98ccb3b5`. After a JSON round trip, compare every distinct subset of each legal payment with the union of fitting complete offers. In reverse pick order, all 39,676 selections matched for available cards and exact option, including key, label and command. Explicit `paymentOptions` expansion matched too. Duplicate and foreign IDs gave no command. All 1,140 reverse-order swaps matched. Neither another seat nor a spectator got swap targets. The reconstructed sets matched the full offers and passed host rejection checks.

## Built interactions

Ran the three lints, typecheck, 196 logic tests and build. Served the build with `API_PORT=48961 bun run start`. Used disposable incognito storage on 127.0.0.1 and localhost. Imported `toSave(world)` with a fresh `createRecording` through Continue. Sampled documents matched 1440×932 and 1728×1117 with no document scroll.

- **Debug Infiltration.** At 1440, chose Buenos Aires and Calcutta by keyboard, scratched one cover and reached nine cards. Re-selected a token to release it, then swapped two others. Escape from a hatchway returned focus to it. At 1728, skipped the Panel and recovered Riyadh and Toronto in discard order. At the Greenhouse hatchway, Novosibirsk alone gave no confirmation. Buenos Aires reached 10. Adding Delhi reached 14. The footer named the paid Cities and total. Focus moved to the tunnel. Undo restored seven cards and four actions.
- **One screen.** At 1728, hovered Unlock for 466 choices. From Karachi → Use card → Unlock → Greenhouse, Karachi stayed selected. Clicking Rome in hand marked just those two slots and offered 16. Paid and undid. Declining the Office left seven cards. At 1440, chose five of eight in the mission, saw the other three disabled and reached Debrief 107. The Office spread showed all 35 discards and Washington + Sydney led to the scratch. The Panel accepted a first click and Tab, Enter on another token. With the JavaScript reduced-motion media query emulated at 1440, paid 19 to Medical Ward from Orders. The sheet settled immediately, and Undo restored all eight cards. OS-level CSS motion preferences were not changed.
- **Shared Laboratory.** Muted host at 1440 and guest at 1728. The guest saw 466 choices and a disabled Greenhouse hatchway with 232 alternatives. Istanbul + Rome paid exactly 10. Repeated with Delhi + Rome. The guest’s blueprint held four actions while busy and showed three and the tunnel log after settlement. Undo returned the cards. With sizes reversed, exchange seat four’s Weekend Rendezvous for Counter-Intelligence from the deck before import. The guest moved Saigon to Game End while the host had Shanghai picked. Focus and selection stayed on Shanghai. Warsaw made 10. Both logs showed the opening. Undo restored all eight and retained the Event.
- **Guest decisions.** Host on seat two, guest on seat one. At 1440 the guest opened the Office from the room, chose Toronto and Hanoi, confirmed the scratch with Enter twice and continued. Both saw the loss and two pickups, then 9/7. At 1728 the guest swapped Africa and Allied on Manufacturing–Clinical Trial and Control–Medical Ward. The 1440 host could inspect both disabled targets and saw the exchanged faces and log after the crossing.

Binding delta zero. No new motion, controls or anchors. Payments use the existing seat and hand slots to Player discard, recovered cards return from discard to the owner, and the blueprint owns the swap between fixed slots and the closed edge becoming a tunnel. Cancellation stays local. The existing projection reset clears private picks and retains an unaffected action only when its source still matches. No full campaign replay, physical display motion audit or long-duration leak measurement in this rehearsal.

## Integrated room

On the build with `eece8151`, `36b866a1` and tabletop protocol 13, the four-person Office, Panel and Laboratory fixtures passed world validation. Their owner lists fell from 596, 172 and 526 entries to 2, 2 and 7 respectively. The lists encoded to 1,087, 455 and 2,613 bytes. The previous protocol was rejected with “Incompatible tabletop version”.

At 1440×932 and 1728×1117 the Office accepted Khartoum and Bogotá, scratched one mark and returned to List discards with nine cards. The Panel exchanged #6 and Asia on the two Entrance passages. This resolved a pending choice, with no Undo offered in the restored fixture. The Laboratory offered 232 alternatives for the Greenhouse hatch. Istanbul and Rome paid exactly ten, leaving three actions and a traversable tunnel. Undo restored the closed hatch and four actions.

Repeated that last payment in a local three-client room. Only the 1440 guest controlling Martin could choose the cards. After Undo the 1728 host, 1440 guest and 1440 observer all showed four actions, the Laboratory entry at the top of the log and no document overflow. These were controlled starts.
