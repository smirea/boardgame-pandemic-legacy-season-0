# Returning to a paired PEARL door

H01–04 · Built Chrome, four synthetic seats, December CIA seed 42. At 1440×932 on `230fd720`, use Infiltration → Approach a room → Clinical Trial Room → Archives. Press Enter on Door 8, choose Buenos Aires and confirm Spend 1 action. Agent 1 entered Archives while keyboard focus landed on Records Room.

The sealed button now stays with the half entered on the accepted infiltration step. Both halves retain the door label under the flap. No additional focus call, input binding, cue or save field. The other room has its own button after opening.

## Rehearsal

Use Approach in Infiltration and import the corresponding `toSave(fixture("pearl", "Approach", room, { edge }).world)` through Continue → One screen. Choose Infiltrate if the door also offers Unlock hatchway. Use Enter on the door, card choices and Spend 1 action, then Continue in live play. I used ordinary motion at 1440×932 and reduced motion at 1728×1117. Each row returned to the occupied button in both surfaces at both sizes, except for the live token handoff below. No document overflow.

| Door | Printed edge | Arrival |
| --- | --- | --- |
| 8 | p-e10 | Records Room, one Action token |
| 8 | p-e11 | Archives, recover a City |
| 10 | p-e7 | Medical Ward |
| 10 | p-e14 | Director's Office, optional scratch |
| 11 | p-e9 | Access Panel, swap available |
| 11 | p-e15 | Manufacturing Facility, one Action token |
| 2 | p-e1 | Gatehouse |
| 7 | p-e10 | Monitoring Room, live focus on Entrance–2 token 1 |

The v15 offers showed the door number and visible costs before entry. In Two routes, Door 10 offered Corridor and Tunnel. Rapid Enter after confirmation left the Director's Office focused through the corridor at 1440 and Medical Ward through the tunnel at 1728. Replay as spectator retained the replay control and disabled the room. Live Continue kept the reading focused until dismissal. A second Enter just after payment followed by moving focus to Open full action log after Continue left it there on entry to Director's Office and Manufacturing Facility. Starting from Orders → Infiltrate → Door 11 at 1728 returned to Infiltrate. Enter on the arrived Archives opened its City picker on Cairo.

## Connected views

Hosted the staged saves on loopback as p1 with an unseated browser at the opposite size. The observer kept Open full action log focused and the occupied room disabled. Reloading each host restored the occupied room with no flap or forced room focus.

- At 1440 the pawn center moved from Clinical Trial Room (781, 678) to Manufacturing Facility (528, 686). Both halves were covered in the first busy frame. The focused label changed from Door 11 to Manufacturing Facility about 239 ms later. The sheet settled after 534 ms.
- At 1728 with reduced motion, the last Continue frame had the pawn at (937, 812). The next sampled change showed Archives focused at rest with the pawn at (666, 618).

Passed lint:ci, lint:design, lint:arch, typecheck, test (219 passed) and build (chunk size warning). The shared runs sampled two arrivals on local clients. No earned campaign or remote network was involved.

## Returning from the reading

The combined review found a regression after `24d4fe3e`. On `9ec8827e` with reduced motion, continuing from the reading for Door 11 → Access Panel selected Leave them in place. Door 8 → Archives selected Choose. The new preference for a pending discard or Begin turn was also catching room decisions. The new exception preserves the original control through a room decision. A required token reveal still takes priority. If the trigger has gone away, prefer the occupied room over the decline button.

In the rebuilt app the Access Panel stayed focused in Table at both sizes. One screen retained the occupied Access Panel, Archives and Director’s Office buttons at both sizes with reduced motion. Enter on Access Panel focused the Entrance–Courtyard token. Enter on Archives opened the card picker on Cairo. Ordinary motion also kept focus on Access Panel at 1440 and Archives at 1728 through the reveal and after the pawn settled. No new binding or additional movement.
