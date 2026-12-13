# Closed PEARL rooms

Full spoilers. B04, H01–03, D04 and V04. Synthetic starts from `2d145c95`, four seats, seed 42. No earned campaign or shared storage.

## Projection

In the [Rule R fixture](../../apps/ui/src/lib/debug/infiltration.ts) the original owner view named pearl-gatehouse in the action, key and corridor, pearl-courtyard in the refused corridor and pearl-laboratory in the objective. Other viewers received the move in observed actions. The Greenhouse regression failed on pearl-holding-cells before the correction.

A closed corridor now carries its printed edge without the destination ID. The active list's closed moves travel in `game.crossings` with the same position, player and exact reveal cards. The order key uses the edge. `viewOptions(view)` reconstructs the viewer’s commands and `viewOptions(view, "active")` supplies the active rows for inspection. The other endpoint comes from the current room and that edge, including when a door covers two rooms. The host validates the ordinary command. The objective keeps its printed description and gains the room ID when the door opens. The static pack, rules, full host options, saved worlds and recording format stay unchanged. Coordinate the tabletop version at integration.

For each site approach each wall from both ends, repeat at zero actions, add a Tunnel on each hatchway and open the destination door at PEARL. Also project Rule R, Two routes, Entry, Empty hand, Revisit, Open, Observe, Spent, Computer, No computer and Visit at each PEARL room. Compare owner, second seat and spectator after a JSON round trip. Across 609 projections no closed PEARL ID appeared. Checked action and decision labels, keys, refusals, corridors and observed offers for closed names. The two Sabik sites have their own visible Entrance. Reconstructed lists matched compact host orders in order and passed rejection checks, including 2,193 crossing commands and 66 decisions across perspectives. Reversing each selected subset in the owner's compact site payments produced 6,231 validated payments.

## Built interactions

Used a private loopback server on port 49387, isolated Chrome contexts and fresh backups from `saveCampaign(world, null, createRecording(toSave(world)))`. Both 1440×932 and 1728×1117 fit the document. Checked ordinary motion and Chrome reduced-motion emulation.

- In Debug Infiltration, Rule R via Entrance–2 token 1 focused Spend 1 action. Enter made the sheet busy then returned to the same token with Gatehouse visible. The room itself worked at 1728 with reduced motion. From Clinical Trial Room, Door 11 put the pawn in Manufacturing and exposed Access Panel separately.
- In One screen at 1440, use Orders from Records Room toward Door 7, reveal Istanbul and continue the reading. Focus reached the first Entrance–2 back. Two Enters revealed only #6. Tab and Enter gave #5. Replay ended with both reveals and returned to the closed door at Start. From Courtyard, Delhi at the Door 11 token reached the Access Panel choice and exposed Manufacturing. At 1728 the Gatehouse replay went from Door 2 to Gatehouse and back. A separate exact-ten payment and Undo restored four actions and seven cards.
- With a 1728 host, 1440 guest and 1728 spectator, the guest used Lagos in hand to reach Door 11 from Clinical Trial Room. All three saw the two rooms and three actions. Guest focus returned to Lagos. With a 1440 host and spectator and 1728 guest, pay Novosibirsk and Buenos Aires from Greenhouse. All three saw a tunnel to Door 14 and four alternatives to Shanghai. Undo restored the closed hatch and 106 alternative payments. Pay again, reveal Shanghai through the tunnel and continue. The return passage now named Laboratory. The host accepted Shanghai, Delhi, Istanbul, Warsaw and Rome for the mission and advanced the reading.

Binding delta zero. The existing seat and token `data-slot` anchors, flap, edge and hand slots stay in place. The portrait travels from its former room to the selected side, the hatch opens in place and Undo returns the payment from discard. Replay seeking settles at the chosen frame. No new motion path. No production relay, earned recording or long-duration performance check.

Passed all three lints, typecheck, 211 tests and build. The build retained the large-chunk warning.

## Playtest status after review

Neon independently checked 1,025 projections and found a formatter issue. Both engine lab formats appended `/undefined` when the objective room was absent. With separate synthetic Rule R and Open saves, ran the lab daemon and `./apps/playtest/play --as p1 status` in scratch and checked compact state directly. Both now print `site=pearl` while closed and `site=pearl/pearl-laboratory` after opening, retaining the printed description and five-card cost.

## Version 15 integration

After `bfbc44a8`. The receiver requires version 15 for edge offers. Saves and recorded actions still carry exact moves. I serialized 295 views on the integrated game. For each of the four seats and an observer, compare the reconstructed active crossings to the engine commands after JSON transport. Check each room ID against that position’s opened doors. Observe starts with a partner in Gatehouse and doors 1 and 2 open. No unearned IDs or differences in payments. The sample includes the eight Rule R, Two routes, Computer, No computer, Observe, Wrong alias, Empty hand and Spent positions and the Visit, Revisit and Open cases across seventeen room entries.

At both laptop sizes, use the Rule R state in Table and One screen. Select Door 2, confirm Santiago with Enter, then continue the Area 2 reading. Focus reached the occupied Gatehouse. In a local room the 1728 host chose the same move. A second seat and observer at 1440 saw only Door 2 before the command and Gatehouse after. The second seat continued for everyone. All three reached three actions with Gatehouse on the blueprint. No document overflow. The two remaining seats were away.
