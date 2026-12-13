# Returning from the Field guide

December 13 · B02 D06 T05 V04 · Built Chrome on the worktree server, fresh profiles and local signaling. Used 1440×932 with ordinary motion and 1728×1117 with reduced motion. Neither document dimension overflowed. All six root checks passed, including 234 tests.

## Live table

- In Table & Turns, resume the two-seat Prologue at temporary alias selection. Open Field guide, press Escape, resize and repeat with Close. Focus returned to the guide button.
- In One screen, use Table menu → Field guide from the Prologue lobby, the opening reading and temporary alias selection. Return with Escape or Close. Space on the returned menu button reopened the menu. Repeated with tips off and on. The guide left the reading and alias choice in place.
- Host a new room with two players, skip training together and vote to start January on the larger host. Open the guide through the menu. The smaller guest completes the vote. The host stays in the guide. Escape focused the briefing menu. On the signing desk, opening the guide from a tip returned to that tip.
- Open the first passport and disconnect the guest. From **1 away · Seats**, open the guide. Close returned to Seats. Repeat with the guest rejoining while reading. Escape reached **Next page · Regions** on the open passport. Sign the first alias, open the guide on the host and let the guest sign the second. The guide stayed focused until Escape reached the new briefing menu. The guest also returned to that menu after inspection.

## Replay

Use seed 42 with two players in training and three for January. Record accepted commands from the lobby through the first loss using advanceThroughMonth. Include BEGIN_JANUARY in the second recording. Import as pending replays in a disposable lobby backup and open Replays after leaving.

- January 8/81. Open the signing guide. Escape twice, open the board’s Field files or Field guide, then Escape twice. Focus returned to the signing guide. Space reopened it on frame 8. Step forward closed it on 9 and kept focus. End from the guide reached the retry lobby at 81. Both inspections worked there.
- January 12/81 and Prologue 8/64. Play with the ready guide open held the position for over two seconds at 1×. The same held for Field files while inspecting the board from 12 and on the board at 13. Next turn with the guide open landed on 23. Opening the guide during playback held 23 until Step back reached 22. Start, End, the slider and step buttons kept focus on manual seeks.
- Prologue 9/64. Play waited for Escape, then reached 10. At 25, Step forward kept the folder open through the turn change. Seeking to zero with the guide open removed it. Right and End inside the reopened guide stayed at zero. Browser database contents hashed identically before and after the Prologue pass.

Inspection uses the current table projection and makes no command calls. These checks covered the opening and retry surfaces. They did not audit the full guide text or later campaign disclosures.

## Motion inventory

One additional Campaign focusout binding (454 total against the 453 baseline), no new motion path. The guide still rises over the current surface. Closing returns to the opener or the current cover if the opener went away. The signing button stays mounted and hidden during the board fade. A manual step dismisses the guide alongside the recorded transition. A jump replaces the table quietly. Play waits for either open sheet and resumes on dismissal unless paused.

## After independent review

Neon reproduced three additional focus losses on `2c602bc7`. Repeated the following on the rebuilt client with the same synthetic data.

- At 1440, open Table menu → Field guide in the lobby, briefing and temporary alias choice. Use the footer to reach the last page. Also return to the first in the briefing. When a footer arrow disabled itself the guide dialog regained focus. Escape returned to the menu opener. Space reopened the menu in the lobby and alias choice without starting or choosing anything.
- At 1728, in the recorded Prologue, Right and End on the last page and Space on the first left the guide open on frame zero. Step forward dismissed it and held focus on frame one.
- On the larger January host, disconnect the guest at the signing desk. The Seats button stays mounted and hidden during inspection. Close with tips on and Escape with tips off both returned to Seats. Open Passport → Change, then Seats → Field guide. Reconnect the guest while reading. Escape at 1728 and Close at 1440 both focused the selected Research Assistant slip. Escape from the picker returned to Change occupation.

Both viewport checks had zero document overflow. The six checks passed again with 234 tests.
