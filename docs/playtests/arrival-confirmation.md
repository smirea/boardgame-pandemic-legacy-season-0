# Hatchway payments and pawn arrivals

**B03, C06, C09, E03, E05, V04 · December 13, 2026.** Built from `ff4c9520` with the changes here. Ran `bun run build` and `bun run start` on the worktree port. Used synthetic seed 42 saves with three seats in isolated Chrome contexts. Started in Table & Turns and imported fresh copies through Continue → One screen. At 1440×932 with ordinary motion and 1728×1117 with reduced motion, document width and height matched the viewport.

## Paying at the Greenhouse

In Lab 9, open the closed passage to the Laboratory or choose Unlock hatchway. Before the fix the custom discard grid showed only city names. It now uses the same marker as Infiltrate once per card. Peking 2 and Warsaw 4 left no Spend button. Replacing Warsaw with Moscow 8 offered the engine’s exact 10. Enter spent one action, left Warsaw and opened the tunnel. Undo restored the closed passage. At the larger size, selecting all three offered 14. Cancel kept three cards and four actions. Reopening and paying left no cards and three actions. The threshold is printed guidance from [Rule U](../game/records/tile/564211.md). The engine still validates each selection and supplies the completed total.

## Flying to New York

In the occupation and Event lab swap Agent 1’s Scramble Teams for Airlift in the deck and mark New York contaminated with zero cubes. Before the fix the list named contamination but Airlift confirmation showed only agents and surveillance. Drive or ferry predicted one Symptom without naming contamination.

- In One screen at both sizes, select Agent 2, choose on map, Tab to map aim, type `new` and press Enter. The footer retained Contaminated and one Symptom. Play Event gave Agent 2 Difficulty Breathing. List selection agreed. Drive or ferry kept the same warning with passenger choices. Driving with Allied 1 moved both to New York.
- In Table & Turns, changing to clean London cleared the warning. With a cube alone New York predicted one. A temporary Red Army Doctor targeting Moscow saw the return of all Symptoms. With a cube plus contamination and the remaining Symptoms dealt to Agent 3, Airlift predicted zero and named the exhausted supply. Play logged a shortage of two. This artificial hand also forced an unrelated discard.
- In a private shared room, add one cube and Pursuit to contaminated New York, deducting both from supply. The host chose Agent 1 and carried Allied 1 by list. The footer predicted two Symptoms and Pursuit removal. An unseated browser could inspect the Event and saw no draft. Both clients saw New York, removal of Pursuit and the eight-card hand after play. Only the host could discard. In debug, moving Allied 1 alone previewed Pursuit removal without pawn hazards.

[Motion inventory](../design/motion.md) delta is zero interaction bindings and zero cues. Existing card selection, map aim and confirmation update text in place. Cancel clears the draft without moving pieces. Payment sends cards from hand to discard, Undo restores them, and Airlift carries the pawn and selected teams from their city to the destination. No new animation or restoration path. Arrival uses the same engine calculation on public facts without adding a network field or disclosing the next Symptom.

All six project checks passed, including 219 tests. Keyboard and pointer checks used Chrome. No screen reader or network interruption rehearsal.

## Reopening the list after selection

Neon found a collision in the Events workbench. In the default October example, choose Airlift → Agent 1 → Los Angeles and reopen Fly to. The last row extended 6.1px and 7.5px into the footer at the two sizes. Restored the confirmation-only guard so the grid shows city hazards while choosing and the footer shows the arrival effect once the list closes.

After rebuilding, Toronto, Warsaw and Washington cleared the footer by 11.4px and 13.5px. Hit testing one pixel above each bottom edge reached its own button. Clicking there on Washington showed three cubes and one Symptom. In One screen at each size, reopened after Los Angeles, selected New York with Enter and played the Event. The confirmation showed Contaminated and one Symptom, then Agent 1 arrived with Difficulty Breathing. No document scroll. All six checks passed again.

## Integrated choices

On `f753cd3a` in Table at 1440 and One screen at 1728 the Greenhouse offered all three printed numbers. Two plus four had no Spend action. Two plus eight opened the Laboratory tunnel. Undo returned Moscow and Peking, closed the hatchway and left the same offer available.

Rechecked Lab 1 with Airlift on Agent 1 in Table at 1728 and in One screen at both sizes. Chose Agent 2 and New York by list and by keyboard aiming on the map. The footer named Contaminated, zero agents, two surveillance and one arriving Symptom. Reopened the city list, hit-tested Toronto and Warsaw one pixel inside their bottom edges, selected New York again and played the Event. Difficulty Breathing reached Agent 2. No document overflow.
