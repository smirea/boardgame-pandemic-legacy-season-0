# When the van clears agents

Rehearsed on December 13 with sound muted and normal motion. Start in Table & Turns, seed 42, four people, Cargo Pilot. Then import fresh synthetic backups into Continue on the built local server. The exercise isolates team movement and uses a later campaign position. It does not advance the opening campaign.

- **Drive team → Allied 1 → Washington.** The list shows Active and three removals at Mop Up if the team stays. Toronto has none to clear. Los Angeles keeps its last Pursuit and objective warning and still opens review. Back returns to destinations. Washington takes one click and leaves three actions. End actions previews three, and the Action log records three removed in Washington. Afterward the map reads zero.
- **Neutral 1 → Washington.** Inactive, no removal. End actions has no positive tally and Washington still shows three agents after Mop Up. In a second copy with Allied 2 already in Washington, Neutral 1 is still inactive but the destination reports existing coverage. Carrying Allied 1 and Neutral 1 there together keeps the total at three. The log records one removal of three.
- **Drive or ferry → Washington.** With Cover of Darkness active, select Allied 1. The city has three agents. The preview and End actions both give two at Mop Up. The log shows one removed on arrival and two at Mop Up.
- **Private room.** Use two people and two separate browser profiles on local signaling. Claim one seat each. At 1440×932 and 1728×1117 the van left Atlanta, crossed to Washington and settled once on each screen. Drive it back before ending actions. The preview disappears and both logs show both drives without a Mop Up removal.
- **December CIA, crowded.** At both sizes San Francisco retains the last Pursuit warning even with three agents. Carrying the Allied team shows objective completion above the commit button. Cancel, drive the team and confirm to reach the debrief.

The two laptop sizes also exercised One screen and Table & Turns. A temporary build supplied the lead's map connection to check hover and click at each size. Washington showed the same projection alongside the existing Incident warning. The checked-in destination helper needs the lead to forward marked team routes from GameTable’s cityHint using `routeHint(view, id, routes)` with the same public view as OrderSheet. During a move or Undo, the last settled board can still show a van or Pursuit token in its previous location.

No control, binding, cue or anchor changed. The existing destination and passenger buttons, map readout and End actions show local text. Changing passengers recalculates it. Back and Cancel discard the preview. Van travel, interruption and restoration use the existing board sequence. No new motion inventory row.

## Rapid return and Undo

With the public order view connected in a temporary build, drove Allied 1 from Washington back to Atlanta at 1440×932. Reopened Drive team and hovered Washington within 390 ms. Both places offered three removals if the van stayed, with no claim of existing coverage. At 1728×1117 in One screen, staged a second Pursuit token in Washington, removed it, pressed Z and reopened the route by keyboard. Within 110 ms the hover and list both offered review and removal of one Pursuit token. The controls remained usable.
