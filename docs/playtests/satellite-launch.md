# December · Satellite launch

Read root AGENTS.md fully on entry, handoff and immediately after every compaction. Repeat this instruction in every assignment and handoff.

Branch `satellite-launch-feedback` from `c78581c3`. E10–11, H06, M12C. Rule W applies to each city of the matching region while its token is present. The engine supplies the effective value and the launch cue.

## Reproduction

Used the built client and a private local room. All saves and recordings were synthetic. Start from the four-player December CIA PEARL Monitoring Room fixture, seed 42. Stage the Player draw with Agent 1 inside and Agent 2 in Istanbul. Put Europe and Escalation on top in each order, set Paris to 3 surveillance and keep Istanbul at 1. Import a copy in Debug Table, resume it and draw the cards individually. Repeat with the blueprint open and on the map.

On the base build the log named Europe on the first click, before the card turned. On the second click the Control Room offered destruction immediately and the log said only that Europe launched. The affected operative had to find the rule elsewhere.

## Built checks

- At 1440×932 with normal motion and 1728×1117 with reduced motion, both card orders kept the preceding log through the flight. A Satellite left faceup alone had no effect. The Escalation print and its controls waited for settlement. The host retained focus on Advance threat marker. The connected player covering Agent 2 saw the same launch over PEARL. Escape returned from the full log to its trigger.
- On the map, typed Istanbul and Paris and pressed Enter. Istanbul showed 2 including the active Satellite. Paris stayed at 3 and identified the cap. Escape restored the selected city. In a separate action fixture Agent 2 spent one action to disable Europe from a bugged Control Center. Istanbul returned to 1. The log kept the earlier launch and the separate disable action. Drawing an already-active region produced no second launch.
- In One screen, North America and Buenos Aires brought the active hand to 8/7. Opened Forecast, played it, moved the first Threat with the right arrow and confirmed. The hand returned to 7/7, focus moved to Draw threat and the launch remained in the log.
- Queued Europe, North America and a London fourth agent without waiting. A later Incident report initially exposed both regions during the first flight. After correction the opening log remained, then only Europe was drawn, then both launch results appeared together before London. The two tokens reduced supply from five to three in the recorded engine state.
- Played synthetic recordings at both sizes. Start during the caption cleared it and End restored the settled history quietly. Document dimensions matched both viewports. All six root checks passed, including 223 tests. No tests, game rules, recordings, catalog or timeline definitions changed.

## Motion and integration handoff

Draw first and Draw second retain their existing deck, faceup slot, hand and discard paths. The two draws may still be requested in quick succession. The token travels from reserve to its region. A noninteractive caption accompanies the transfer above the map or blueprint. The stage gives it 2.2 seconds to read and fades it over 160 ms. Reduced motion shows the settled result with an immediate exit. The next batch can interrupt the caption. Restore, seek and cancellation clear it. The launch entry remains available in the action log.

BoardSurface.pendingDraw() exposes the game before the earliest unsettled Player draw when it precedes any Incident or deal report. Preserve that ordering when integrating the lead's report and focus work. GameTable keeps live hand destinations and legal commands, masks the log, cities and Satellite list, and uses the staged pile for faceup inspection. The existing order focus return covers the Escalation pause. No new controls.

## Independent review follow-up

Neon XHigh reviewed `ca279fd3` and identified five gaps. Rechecked the corrections in the built app with fresh synthetic fixtures. Used 1440×932 with normal motion and 1728×1117 with reduced motion. Document size matched the viewport throughout.

- In Debug Table, One Quiet Night skipped the Threat step after Buenos Aires and Europe. Before the correction the next player saw Istanbul’s loss of 2 while the card was face down. The warning and Begin turn now arrive together on settlement. Pressed Begin turn at both sizes.
- Over PEARL the announcement now lives beside the inert board. Chrome’s accessibility tree contained the status and its consequence at both sizes. Actual screen reader speech was not checked. On the map, hovering the edge of occupied Istanbul or typing its name showed 2 including the Satellite. Paris showed 3 and the cap by mouse and keyboard.
- Opened three inspections on separate connected clients while the host drew Europe followed by Escalation. Forecast kept “Finish revealing the pair first”, Pursuit kept “Next Escalation” and Field files → Reserve → Pieces showed five Satellites. After each client’s own landing, Forecast required Escalation resolution, Pursuit said “This Escalation” and the supply fell to four. The open inspections kept focus. Field files still receives the moving card stock independently of the staged Satellite count.
- Played Escalation then Europe in One screen and Replay at both sizes. Escape from the log returned to its trigger. Replay Start cleared the caption. End restored one launch line without replaying the notice. All six checks passed again with 223 tests.

The launch caption moved from TableCards to BoardSurface with the same position, timing and interruption behavior. Desk passes staged tokens to CityAim. GameTable.visibleView() supplies the Field files projection. BoardSurface.pendingPair() keeps an open Event inspection on the unresolved pair even when both clicks queue together. No new controls. The lead owns the adjacent Incident and payment changes and the shared motion inventory.

## The second card and the next Event

Rechecked the built table after `69b19156` at 1440×932 and 1728×1117. Used separate copies of the December turn before and after taking the first card, changed the player names, gave the off-turn seat Forecast, varied the next card and kept the original campaign closed. In the private room Clare drew, Martin kept Forecast open, and Nina followed the other two seats. Previously Martin could play at about 473 ms, during Leningrad's transfer. The Satellite was still unseen. Escalation would have kept the Event locked, so the difference gave away part of the draw.

With normal motion, Forecast now kept its pair restriction while Leningrad and the Pacific Rim Satellite were moving. It became playable on landing at about 1.79 s, when Orders offered the Threat draw. Played Forecast and confirmed the six cards. Paris with reduced motion unlocked at the same boundary. An Escalation held the pair until the threat marker decision. With One Quiet Night the turn passed to Martin after the pair. Clicking both draws in quick succession worked with the Satellite first. The first draw still allows the second draw. Hand destinations remain available throughout. These were controlled runs with three seated clients.

In a reduced-motion double launch, the guest saw Pacific Rim and Europe together from 1,027 to 3,250 ms. The second draw had started at 631 ms. On a quick Threat draw the caption survived the São Paulo Infection, then cleared on its own after 2,213 and 2,212 ms at the two sizes. Before the change a queued draw could erase it before paint. One screen with normal motion held the text through its fade for 2,333 ms at both sizes, even with the board at rest. The reading clock follows Replay speed. Restore and teardown cancel it. No additional input or save fields. These measurements concern rendered text, not screen reader speech.

## Hands during a fast pair

Rechecked in the built app after `5303fd76` with private three-person copies of a December draw. Clare drew twice in quick succession while Martin kept Algiers open. Swapped 1440×932 and 1728×1117 between host and guest. Before correction the hand read five while Leningrad was still in flight. An unseen Escalation also closed Algiers early. Keep the measurement slots for both cards, but use only landed cards for hand counts, affiliation groups and inspection.

- With ordinary motion, Martin saw three cards while Leningrad lifted, four as Paris followed at 763 ms and five on landing at 1,838 ms. Algiers stayed open. With an Escalation second the inspection closed at 1,858 ms, together with the Escalation decision.
- At reduced motion, a forced discard gave six, seven then eight cards. Algiers closed with Over hand limit at 754 ms. With a Pacific Rim Satellite second, both players saw three during Leningrad, four during the Satellite and four after landing. Algiers remained open into Draw threat.
- In One screen at both sizes, let the Pacific Rim announcement finish, begin the next turn, end actions and draw Europe then Paris. At reduced motion, every sampled frame of the second announcement read opacity one over the reading interval (750–2,966 ms and 754–2,980 ms from the start of the capture), with zero document overflow. The former one-millisecond exit left a negative velocity for the next launch. The playback logic check now covers a settled actor starting again. Interrupting an active actor still carries its velocity.

These staged pairs exercise visibility and focus. They do not measure screen reader speech or a physical display’s refresh rate.

## When another command follows the draw

On the build after `ac8983df`, kept the two commands for drawing separate. In private copies with an ordinary-motion guest and reduced-motion host, the host acted again while the guest was looking at Algiers. The guest’s view of the drawing player’s hand now uses the result of the pair until it lands. Subsequent commands have their own transfers.

- At 1440×932 the guest saw six cards while Leningrad moved and seven as Paris moved. Before correction the count dropped back to six during Paris when the 1728×1117 host discarded Hanoi. Now seven remained until Paris landed. Hanoi then traveled to the discard and the count stayed at seven. The host saw eight at the hand limit and seven after discarding.
- With the sizes exchanged the host pressed Draw threat as soon as a plain pair settled. The guest saw three, four and five in sequence. The enlarged Algiers stayed open through Paris and the São Paulo Threat. It used to close as the second command took over.
- One screen at 1728×1117 kept the first seat at the bottom while Leningrad and the Pacific Rim Satellite moved after One Quiet Night. The second seat took over on landing at 1,520 ms. The earlier handoff occurred during the first lift.
- In Table & Turns at both sizes and One screen at 1440×932, drew Leningrad followed by Prague with a matching Monitored liability. Previously the scratch appeared over Leningrad and Prague disappeared. The scratch now waited until the first frame without a traveling card, 2,371–2,430 ms from the start of the capture. The reduced hand in the earlier saved scratch was also reproducible in logic. The regression checks both cards and the still-hidden mark on restore.

Reloaded a copy saved on that scratch at both sizes. The hand showed five (two Allied, three Soviet), the scratch was available, and no card was moving. From position zero in 1× Replay, the second card moved before the read-only scratch appeared, at 3,485 ms with reduced motion on 1440 and 4,595 ms with ordinary motion on 1728. The five cards remained visible to the summary. There was no live scratch control in replay and no document overflow.
