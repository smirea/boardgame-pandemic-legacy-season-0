# Forecast through two Escalations

December 13, 2026 · E10, D05–06, V04, E11 · October spoilers · built at `674b3253`

The full deck kept the six ordered cards together under the shuffle. With six cards left, moving Atlanta from first to last changed **both** bottom draws. Reloading either side of the room preserved the current response. No product defect found in these runs.

## Reproduce the two starts

Use [the Events table](../../apps/ui/src/routes/debug/events/fixture.ts) at seed 42, four seats. Stage `playing.draw`. Give Agent 2 Forecast and Counter-Intelligence using `removePlayerDeckCard`. From the remaining first eleven Player cards move all except Escalation 1 to discard in order with the same helper. Swap Escalation 2 with the card at index 1. The first two piles now have one and twelve cards. Put Allied 1 in Washington.

Keep all 39 Threats for the first start. For the second, append everything after the first six to Threat discard in deck order and set `threatStrataSizes` to `[6]`. Both passed `violations`. Import each with `toSave` and an empty `createRecording`. Only the starts were staged. No subsequent command, checkpoint or replay frame was injected.

Used Table & Turns first, then Home → Continue → Import on the built app served by `bun run start`. Fresh private contexts on loopback. Agent 2 hosted and Agent 1 joined by code. Full deck used a 1440×932 ordinary host and 1728×1117 reduced peer. Swapped those roles for six cards. One screen ran the full deck at both sizes with the same motion preferences. Document dimensions matched both viewports in the sampled live positions. Used Enter for actions, arrow keys for ordering and Escape to leave inspection. Focus started on Atlanta and followed the card.

## Full deck and live recovery

Play Forecast before drawing. Move Atlanta right three times and confirm. Before getting a seat the peer saw “Waiting for Agent 2” during Forecast and no known-card control after confirmation. After seat approval, Decks showed Warsaw, Hanoi, Pyongyang, Atlanta, Santiago and Riyadh in that order.

These are successive stops in the same One screen history at each size. Reload at each row unless otherwise indicated.

| Stop | What resumed |
| --- | --- |
| First Escalation turned | 47 Player cards, Draw second card. Counter-Intelligence said “Finish revealing the pair first”. |
| Second turned and marker advanced | 46 Player cards, slot 2/6, Draw bottom Threat. Counter-Intelligence said “Wait for the Intensify step”. |
| Washington landed | Three agents added, 38 Threats, 27 discarded. Use the response prompt to move Washington City to Game End. Washington Infection is a separate choice. |
| First Intensify | 64 Threats, Spread pursuit. No known top card in Decks. The peer also saw two faceup Escalations, 12 Player discards, zero Threat discards and one Game End card. |
| First spread | Madrid, New York and Paris added. Four leads, eight left. Advance marker for 2 of 2. |
| Second bottom landed | Slot 3/6, Peking gained three agents, 63 Threats. Intensify returned Peking alone. |
| Second Intensify, Save and leave → Continue | 64 Threats, second Spread pursuit due. Both One screen tables and the seated peer could inspect only Peking at the top. |
| Debrief 172 | Resumed the reading. Washington blocked a route, East Berlin and Prague caused failure. Continue released two Threat draws. In the room Agent 1 advanced the reading for both. |

Peking triggered an Incident. Johannesburg came from the bottom, with no South American safehouse to lose. Istanbul added a cube. Agent 3 received turn 2 with 61 Threats. Player discard ended with Forecast, Counter-Intelligence and the two Escalations in order.

A six-card peek cannot change the bottom of 39. Nor can Decks inspect through a shuffled group, since [the view](../../packages/game/src/view.ts) stops at the first group larger than one. Checked the actual downloaded recording separately. After command 8 the 26 shuffled cards covered the six single positions and 32 unknown cards. At command 12 Peking sat above those 26, the same six at positions 28–33 and 31 unknown cards. The final groups were 25, six singles and 30.

## When Forecast reaches the bottom

Move Atlanta right five times. The seated peer inspected Warsaw, Hanoi, Pyongyang, Santiago, Riyadh and Atlanta after confirmation. The first bottom changed from Riyadh to Atlanta. Both viewers saw Atlanta gain three agents. Reload the peer here. Agent 1 returned to the same seat waiting on Agent 2 with 5 in stock and 60 discarded. Skip the response. Intensify returned 60 above the five singles. Spread, advance again and draw Riyadh from beneath that shuffle.

In Table, returning Riyadh alone led to the second spread and reading. In the room reload the host before responding. Both viewers retained Riyadh +3 and the second response prompt. Only Riyadh was selectable. Send it to Game End. Intensify logged zero returned and left 64 in stock. The peer had no known top card. The recording retained the group of 60 above Warsaw through Santiago. The second spread still reached Debrief 172.

## Replay and limits

At both sizes open the full One screen recording. Step to 1/16 for the original six, then 2/16 for the committed order in Decks. Seek by keyboard to 8/16 and step through 12/16. The known control went from absent to Peking alone. The reading occupied 13/16. At 16/16 the Incident and Istanbul were in the log. Return to Start, close Replay, reopen the save and download again. Both worlds and both recordings were deeply equal to their respective pre-Replay downloads. The short room replay reached 14/14.

Engine replay matched the downloaded worlds with no violations at the 12-command stop, all three 15-command finishes and the 13-command short room finish. All six root checks passed, including 225 tests. This covers synthetic local saves and settled disclosures. It excludes remote latency, slow artwork, a Forecast left open across a draw and the earned campaign.
