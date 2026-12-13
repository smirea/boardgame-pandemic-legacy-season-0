# Returning from a PEARL passage

B02, E05, H03, H04, V04 · December 13. Read root AGENTS.md fully on entry, handoff and immediately after every compaction. Repeat this instruction in every assignment and handoff.

On `3ca3ce64`, a seated guest at 1440×932 with reduced motion clicked the Door 8 corridor token from Clinical Trial Room, chose Buenos Aires, spent one action and pressed Enter on Continue. The focused element was again Token 1, now disabled. Archives had the pawn and offered Choose. The same One screen attempt already worked. The guest can return to the still-mounted passage before the reading arrives.

The deciding seat now prefers the room containing the acting pawn over the saved trigger. A required reveal still comes first. No new binding, cue, animation or save field. The reading gives way to the covered door. The pawn travels from the origin to the entered half while the flap clears. The focused button gains its room name and becomes actionable on settlement. Reduced motion shortens the crossing. No delayed focus call competes with another selection.

## Rehearsal

Built Chrome, four synthetic seats, seed 42. Import the save from the Infiltration Approach fixture with the corresponding PEARL edge object. Use September for Loading Dock and December CIA otherwise. Start in Table & Turns, then use fresh One screen and Host online copies. Shared checks used an isolated loopback signal server, a guest with the fixture's p1 identity and an unseated observer. No earned saves or remote network. Both document overflow dimensions measured zero at both laptop sizes.

- Table & Turns first. At 1440×932 reduced, p-e11 returned to Archives and Enter reached Cairo. At 1728×1117 ordinary, use the p-h3 hatch itself from Monitoring Room. Discard Buenos Aires and Novosibirsk to unlock it. Activate the same tunnel, reveal Delhi, spend one action and Continue. Door 8 became the occupied Archives button.
- One screen at 1440 ordinary and 1728 reduced. Orders → Infiltrate → Door 8 at 1440 and the corridor at 1728 reached Archives. The p-e14 token reached Director's Office and p-e3 reached Loading Dock at both sizes. Doors 4 and 12 offered no room decision. Focus stayed on Barracks and Clinical Trial Room with ordinary motion and went to End actions with reduced motion. Also crossed p-h3 at 1440 reduced.
- Shared guest. Repeating the original corridor at 1440 reduced now focused Archives and Enter opened Cairo. The paid hatch crossing worked at 1440 reduced and 1728 ordinary. At 1728 the same focused Door 8 control became Archives. Orders reached Archives at 1728 reduced. The paired Door 10 button → Infiltrate → Istanbul reached Director's Office at 1440 ordinary. The observer's room remained disabled and a previously focused Open full action log retained focus.
- Interruption. Reloading One screen during the Door 10 reading restored Continue at both sizes. Moving focus to Open full action log after Continue kept it there through settlement. Reloading again restored the choice without forcing focus or repeating the reading. The rejoined p1 guest also restored Archives quietly at 1440.
- At 1440 ordinary, Access Panel received focus and Monitoring Room handed off to Entrance–Door 2 token 1. At 1728 reduced, taking Los Angeles from Loading Dock, reading 105, opening 43 and filing the contents reached List discards at 8/7. In Table at 1440 reduced, ending actions in `lab-liabilities-blocks` and advancing both draws and both Threats reached Begin turn.

These checks cover the campaign reading return. The standalone Infiltration page bypasses Campaign and can retain its token. Opening the Loading Dock picker explicitly puts Skip first inside that picker. Taking Cairo directly from Archives without another reading left the room focused with List discards available. These are separate from the handoff after Continue.

Passed lint:ci, lint:design, lint:arch, typecheck, test (222 passed) and build.

## Closing the blueprint during a reading

Neon found a missing fallback on `639d2e43`. Reproduced in built Table & Turns at 1440 reduced. During the Door 8 reading, press Escape, click Return to map, press Escape again and Continue. With the room and original trigger gone, focus reached Turn 1. The return now uses the enabled primary order when the room is absent. It excludes the separate decline control.

Rebuilt and repeated the interruption in Table and as a seated guest at 1440 reduced (Archives) and 1728 ordinary (Director's Office), then One screen at 1728 reduced (Archives) and 1440 ordinary (Director's Office). All six reached Choose with the map still visible. Enter opened the picker. Its first item was Cairo or Decline respectively. The shared observer kept the action log focused. The guest also reached Access Panel when token selection reopened the blueprint after inspection, and Archives when the blueprint stayed open. No document overflow. All six checks passed again with 222 tests.

Outside room choices, Neon observed a guest spending the last action on Door 4 return to a disabled corridor token. The ordinary non-decision return is unchanged.
