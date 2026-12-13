# Playing directly on the table

December 13, 2026. Built from the changes over `d541b3a0`. Ran the installed Chromium through the interaction harness at 1440×932 and 1728×1117. Used disposable campaigns and a copy of the February trial ending. Left the earned room alone.

## What changed

The map has a single pointer target for each place. The month and box use their physical surfaces. Their projected rectangles still locate incoming pings. The wardrobe uses the same hover and click gestures across trays. The sticker takes a click or a drag. Peeling and tearing require a pull. An earlier double-Enter confirmation no longer exists.

## What I saw

- On the opening reading, Space advanced the spoken line. On the first training speech, clicking Soviet agents pinned its card. Next showed CIA teams. Previous returned to Soviet agents. Close put the card away. Clicking Reds then Escape opened and dismissed the flying explanation without advancing Coop.
- In Character builder, hovering over the Fedora left the outfit unchanged. Two clicks put the hat on and took it off. With tutorials off, Research Assistant showed no explanation. Turning them back on restored Share Intel.
- In the March position, Washington to Atlanta showed Drive or ferry and one action on hover. One click moved the operative and changed four actions to three. Z put the operative back in Washington with four actions. Clicking the physical month track and game box opened their respective inspections. The deck inspections matched 53 Player and 39 Threat cards.
- On the van move from Atlanta to Washington the preview and End actions both named three agents for Mop Up. Z removed the pending cleanup. The shortcut sheet opened with ? and closed with Escape.
- In both Table & Turns and One screen I passed Rule F, clicked the sticker for Johannesburg and reached the unused Infection cards. Two Enter presses left the stack intact. Pulling about a quarter of the card height returned it to rest. A full pull cleared the stack once and returned to the game.
- Tab and Shift+Tab left the same control in place during the reading, setup, handling, open shortcut sheet and active turn. In a new campaign name field I could still enter text. There was no document scroll at the sampled stops. Modified browser shortcuts are outside the handler.

This pass covered the click paths and normal shortcuts. The two-player cover and the drawing tools have separate checks.

## Second pass on the built game

December 13, working changes over `065c4861`. The two sizes below are 1440×932 and 1728×1117. I used the same Chromium harness with full animation. The private room uses the local server. All staged saves and copies were separate from the players' sessions.

### Arrivals and Undo

- In January turn one, with Neutral 1 in São Paulo, drive Neutral 2 from Lima to Santiago. Before the correction, Z about 180 ms into that trip showed Santiago at 1/1 and Ready for about 218 ms while the van reversed. The objective now stays at 0/1 as the action count goes from 4 to 3 and back to 4. Finish the trip instead and Ready arrives with the van. Undo the completed drive and the count returns to 0/1 on landing. I repeated the interruption with two quick steps in Replay at both sizes.
- In a controlled July Replay, queue Lima → Santiago → Lima on a two-lead Pursuit. At 1440 the second drive was accepted at 396 ms with two leads still showing. Santiago cut the count to one and put the next spread at three at 512 ms. Lima took the spread back to two at 980 ms. The respective samples at 1728 were 449, 549 and 1012 ms. The destination of the last command alone cannot distinguish a round trip from standing still.
- In a staged infiltration at zero actions, End actions showed “Mop Up clears 2 agents” and “Return to Novosibirsk”. I clicked through to Novosibirsk and the first draw. This uses the same projected cleanup as the [van route](team-mop-up.md).
- In a three-person room Clare played Airlift, moving Nina from Washington to Atlanta. Martin could Undo during his Threat phase. I pressed Z during the draw with Martin at each width. Undo was gone by the first samples at 66 and 62 ms, with no refusal. Nina stayed in Atlanta. An ordinary San Francisco draw left 38 Threat cards. An Incident in San Francisco with Santiago on the bottom left 37.

### Inspect, dismiss and play

On the first Prologue page I clicked Soviet agents and Reds. Before the fix, Escape then Space reopened the explanation. Both now advance to Coop's notes. In a turn with two Threats due I opened the Lagos discard and reproduced the same issue. At both widths I dismissed both types of discard and used Space. From the Player discard the first draw was San Francisco, the deck went from 39 to 38 and one draw remained.

At both sizes I hovered the teammate portrait and inspected the fan, including North America, Pacific Rim and Africa. After leaving the portrait I saw 12 and 11 changes in its return, from widths 352 and 422 to 148 and 178 before it disappeared at about 358 ms. See the [portrait checks](portrait-return.md). In the private room I drew marks on the table, opened and closed the shortcut sheet, and removed a mark with Undo last mark. The other seats lost the same mark. G over the board produced a shared pulse that finished on its own. See the [pointer controls](pointer-tools.md).

### Reading and buying upgrades

- I reopened copies of the earned February report. Event funding went from six to seven. Madrid, Prague, Novosibirsk and Jakarta gained surveillance. The illustration used Madrid. The tips ended at x=360 and x=432, before the paper at x=368 and x=442.
- The brief glimpse of the board after Pocket 12 was a return of cards from Game End. The first samples around 185 ms now named the Infection card returning to the reserve. At about 1.18 s the eight cards were going back to the Threat discard. At about 2.29 s the table showed Diversion and Review the budget. I confirmed three upgrade points, checked the existing assets on each alias, placed Code 405 on Kit for one and refunded it. The page corner cleared Place by 20 and 24 pixels. On the January copy, the four new Events shared one Events explanation and the first budget had three points.
- In a separate three-person room Martin led the report. A listener pressing Space could not advance. Only Martin saw Continue. His action took all three clients to the two objective cards. Begin debrief remains a vote before the report. See [the first pass](monthly-narration.md) and [funding and upgrades](funding-and-upgrades.md).
- With a guest on the first March reading I captured Feedback, moved the live table to Lift the lid, then downloaded the guest snapshot locally on the host. The history still identified Martin, the original matching revisions, the reading, 36 filed readings and no current game. The disclosed source text instructs the players to open 0001. The summary did not jump to the opened box. I made no external submission. See [snapshot checks](feedback-march.md).
