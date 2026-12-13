# Returning from the seats menu

B02, B09, D03, V04 · From `5beb6278`. All rooms were local, in three disposable Chrome profiles using the build served by `bun run start`. The host used 1440×932 and the requesting guest 1728×1117. Checked ordinary and reduced motion, swapping the motion preferences for the second January visit. Measured zero document overflow in both dimensions.

## A changing lobby

In Campaign debug, F8, host a new room, join and disconnect the guest. On the original build, Away · Manage seats → Cover seat → Escape left focus on the body. On the corrected build the host reached the lobby menu.

In production, take three seats in a fresh Prologue room.

- With the host's keyboard on the second player line in the menu, have that guest leave their seat. The third player took the same position and received focus. Have the guest take the open seat again.
- Have the third person leave the room. From Away · Manage seats, the second guest requested coverage. Focus reached the question. Approval placed both keyboards on the updated third player line. Escape reached each lobby menu. The original person rejoined and requested the seat back. Both other people approved. Escape again reached the lobby menu.
- Open Seats as host. Reconnect the missing person, then disconnect a different guest before Escape. The replacement Seats button received focus. When the second guest rejoined, focus moved to the lobby menu. Closing from Away before a return kept Away focused until it disappeared. Moving to the name input first left that field focused through the return.

## Beyond the lobby

Imported disposable backups from `createMilestoneScenario`, seed 42, three players, with the first two seats assigned to the host and guest. Left the third away. The guest requested coverage and closed with Escape before the host approved. The host closed after approval.

- In January play the guest kept the passport open and reached Return. The host reached Table menu. Reversing roles on the board and in Wardrobe left the guest on the live table menu and the host on Passport.
- In January forge, before review, the guest reached Identity inside the unsigned booklet. The host reached the selected operative. Repeated with a third assigned person. Dropping and rejoining that profile cancelled a pending cover request and returned the requester to the third player line. Back to table and Escape reached the selected operatives. When the first missing signer rejoined and a different signer disconnected before close, Escape reached the new Seats button. The next rejoin moved focus to the selected operative.
- At Prologue temporary alias selection, the guest reached Take Research Assistant and the host reached Table menu. At the finished CIA review both reached Table menu on the review.

## Motion and interruptions

The menu still rises from the table and withdraws on Escape or Back to table. The request replaces Cover seat in the menu and settles on the updated player line. When a row leaves, the next line takes its place, or the previous line at the end. The attendance button retains its existing preview motion. Focus follows a surviving opener, its replacement or a visible control on the current surface. A later interaction keeps its own focus. No new input binding, cue, animation, vote or save field.

All six Bun checks passed, including 223 tests. No earned campaign, WAN connection or spoken screen reader output was used.

## Setup ends behind the menu

Neon found one more interruption at `305f74d1`. During the menu fade, the inert dialog could still hold focus. Waiting for focus to reach the body skipped the handoff to the live table. The seat handler now uses the existing guarded preference to focus the board menu while the dialog withdraws.

Repeated in the built production app with three assigned profiles on fresh Prologue temporary alias backups. The host and second guest took aliases. The second guest left the room. The host opened 1 away · Seats and the third person took the final alias. Once the board appeared, Escape at 1440×932 with ordinary motion and Back to table at 1728×1117 with reduced motion both focused 1 away · Seats · Table menu. The same button held focus 450 ms later. Enter reopened the menu. Zero overflow on either axis. All six checks passed again with 223 tests.

## Integrated Budget handoff

On the built app after `3ef862e7` I hosted the three-seat February Budget with two players away. From the attendance button I covered the other two seats. The last request became “Martin · Played by you” and held focus. Escape at 1440×932 and Back to table at 1728×1117 with reduced motion both reached Table menu after its fade. Enter reopened the menu. Both documents fit exactly.
