# Forecast through two Escalations

December 13, 2026 · E10, D05–06, V04, E11 · October spoilers · built at `674b3253`

The full deck kept the six ordered cards together under the shuffle. With six cards left, moving Atlanta from first to last changed **both** bottom draws. Reloading either side of the room preserved the current response. A seated viewer can lose keyboard focus when the person playing Forecast confirms the order. See the [peer follow-up](#peer-follow-up).

## Reproduce the two starts

Use [the Events table](../../apps/ui/src/routes/debug/events/fixture.ts) at seed 42, four seats. Stage `playing.draw`. Give Agent 2 Forecast and Counter-Intelligence using `removePlayerDeckCard`. From the remaining first eleven Player cards move all except Escalation 1 to discard in order with the same helper. Swap Escalation 2 with the card at index 1. The first two piles now have one and twelve cards. Put Allied 1 in Washington.

Keep all 39 Threats for the first start. For the second, append everything after the first six to Threat discard in deck order and set `threatStrataSizes` to `[6]`. Both passed `violations`. Import each with `toSave` and an empty `createRecording`. Only the starts were staged. No subsequent command, checkpoint or replay frame was injected.

In Table & Turns I ran the full deck at 1728×1117 reduced through both spreads, Washington’s removal and Continue on Debrief 172. At 1440×932 ordinary I ran the six-card start through both spreads without playing Counter-Intelligence. Each start went through debug before Home → Continue → Import on the built app served by `bun run start`. Fresh private contexts on loopback. Agent 2 hosted and Agent 1 joined by code. Full deck used a 1440×932 ordinary host and 1728×1117 reduced peer. Swapped those roles for six cards. One screen ran the full deck at both sizes with the same motion preferences. Document dimensions matched both viewports in the sampled live positions. Used Enter for actions, arrow keys for ordering and Escape to leave inspection. Focus started on Atlanta and followed the card.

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

In Table, returning Riyadh alone led to the second spread and reading. In the room reload the host before responding. Both viewers retained Riyadh +3 and the second response prompt. Only Riyadh was selectable. Send it to Game End. Intensify logged zero returned and left 64 in stock. The peer had no known top card. The recording retained the group of 60 above Warsaw through Santiago. The second spread still reached Debrief 172. Press Continue on that reading, then Save and leave before drawing any Threats. This gives 14/14 in Replay. Neon independently saved with the reading still open and saw 13/13, ending on the reading. Both contain 13 commands.

## Replay and limits

At both sizes open the full One screen recording. Step to 1/16 for the original six, then 2/16 for the committed order in Decks. Seek by keyboard to 8/16 and step through 12/16. The known control went from absent to Peking alone. The reading occupied 13/16. At 16/16 the Incident and Istanbul were in the log. Return to Start, close Replay, reopen the save and download again. Both worlds and both recordings were deeply equal to their respective pre-Replay downloads. The short room replay reached 14/14.

Engine replay matched five downloaded worlds with no violations. The 12-command download was the 1440 One screen full deck after Peking returned and before the second spread. The three 15-command downloads were the two One screen finishes and the full room host at Agent 3’s turn. The 13-command download was the short room host after Continue. No debug download was counted.

## Peer follow-up

**Focus loss reported to the lead.** In a fresh full-deck room, seat Agent 1 at 1440×932 reduced and Agent 3 at 1728×1117 ordinary. Host as Agent 2. Move Atlanta right once without confirming. Both peers could stay on the map or use Inspect Forecast to see the original six in read-only order. Reload the host. Focus resumed on Atlanta in first position. The unconfirmed move was gone. Escape on the peers returned to a button while Inspect Forecast still existed.

Open Inspect Forecast again on both peers. On the host move Atlanta right three times and confirm. Both covers changed to Known threats with Atlanta fourth. Escape left focus on the document body on both peers, still there after 600 ms. The original Inspect Forecast button had disappeared. In a separate run, Escape from Decks → Inspect 6 known threats returned to Decks on both peers, as did Escape from Decks itself.

### What moved during Intensify

In that separate full-deck room move Atlanta to fifth, remove Washington as above and leave Decks open on the two seated peers. Sample the moving card, deck count and known-card button on animation frames around each host press. Times below are relative to starting observation just before pressing Enter. They describe these runs only.

| Return | 1728 ordinary | 1440 reduced |
| --- | --- | --- |
| 26 onto 38 | At 51 ms New York Infection was moving. Stock stayed 38 and Inspect 6 was disabled. At 380 ms stock was 64 and the button was gone. | By 49 ms stock was 64 with no button. No moving card sampled. |
| Peking onto 63 | At 31 ms Peking was moving with stock 63 and no known button. At 339 ms stock was 64 and Inspect 1 enabled. | At 40 ms stock was 64 with Inspect 1 enabled. No moving card sampled. |

Neither peer had document overflow. In the six-card room Neon also observed Inspect 5 disabled during Atlanta’s return with the 60-card stack, then gone at landing. The zero-card return above was checked at rest.

At the same two additional viewport and motion settings, import the full 1440 One screen finish into fresh profiles, Save and leave and open Replay. Play at 4× and pause at 2/16. Seek to 7/16 and use End. Both reached 16/16 with 61 in stock and no sampled flight during the jump. At 0.5× from 7/16, press Step forward then immediately Step back. Ordinary motion showed New York Infection in flight at 51 ms and cleared it by 269 ms with stock still 38. Reduced motion showed 64 then 38 without a sampled flight. Both settled at 7/16.

All six root checks passed, including 225 tests. This evidence addresses the reorder and recovery cases only. See [the earlier Threat runs](threat-check.md) for exhaustion and immediate loss. These runs exclude remote latency, slow artwork, a Forecast left open across a draw and the earned campaign.

## Returning to Decks

Reproduced the peer issue in January when the host moved Saigon behind Tokyo on a short deck. After the focus repair, repeated with six cards in the built app at 1440×932 reduced motion and 1728×1117 ordinary motion. The seated guest chose Inspect Forecast and pressed Escape. Inspect Forecast kept focus. Enter reopened the inspection. The host used Arrow Right then Confirm order. The guest saw Tokyo, Saigon, Sydney, Karachi, Cairo and Prague without closing the spread. Escape reached Decks · 48/6 on both screens, with zero document scroll. [Losing the seat](folder-role-change.md#returning-from-an-inspection-after-access-changes) while inspecting the piles also keeps focus inside the remaining sheet.

## Losing a seat while Forecast is open

On the build after `ac8983df`, Martin left. Observer Nina asked to cover and Clare approved. Martin rejoined, requested his seat and got Nina's approval first. Clare played Forecast. Nina inspected six Threats, pressed Escape to return to Inspect Forecast and pressed Enter to reopen it. With that inspection still open, Clare granted the final approval to return Martin's seat. This time the decision stayed outstanding. Nina lost access to all six faces, the inspection closed and focus went to Decks (48/6). Tested as Nina at 1440×932 with ordinary motion and 1728×1117 with reduced motion. No document overflow.

Separately, Clare moved Saigon below Tokyo and confirmed the order with Martin watching. His open inspection changed to Known threats with Tokyo first. Escape still returned to Decks. This covered the ordinary confirmation path at 1440×932.
