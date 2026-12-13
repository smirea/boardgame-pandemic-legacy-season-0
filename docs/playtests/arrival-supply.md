# Several operatives arriving together

B03, C06, C09, E03 and V04 · December 13, 2026. Built from `5703e9ca` with this change. Used `bun run start` on the worktree port and fresh Chrome contexts at 1440×932 with ordinary motion and 1728×1117 with reduced motion. Both document sizes matched the viewport in play. No earned saves.

## Weekend Rendezvous

Start from the four-person occupation and Event lab with seed 42. Exchange Scramble Teams for Airlift from the deck. Give Atlanta and New York one cube each from supply and mark them contaminated. Give Agent 2 the Army Doctor contact in Atlanta and one Symptom. Leave one Symptom in supply. In the first debug run Agent 3 held the extra cards and had a mandatory discard after play. For the live copies move four cities from Agent 3 and two from Agent 1 to discard, then distribute the extra Symptoms within hand limits.

- Table & Turns initially showed only the travelers and destination in the footer. After rebuilding, select Atlanta by list or keyboard map aim. The footer showed two agents, two surveillance, one cube and contamination. Select Agent 2, 4 and 1 in order. Return all, gain two and gain zero short two. Toggle Agent 2 off and on. Agent 4 gains one short one, Agent 1 gains zero short two and Agent 2 returns all. Enter played the Event with Allied 1. The log showed the shortage, team move and return.
- Escape left the hand intact. Airlift to Atlanta with Agent 2 showed clearance. Reopening Fly to hid the warning while the list was open. New York with Enter showed one gained and one short. Allied 1 alone had no pawn forecast.
- Continue → One screen at both sizes. At 1440, Clear and reselect in the opposite order. Sending Agent 2 before Agent 4 gave Agent 4 both cards. At 1728, Agent 4, 2 and 1 gained one, returned one and gained one respectively. The log recorded Agent 1 short one. Focus returned to Drive or ferry.
- In a password-protected room the 1440 host selected Agent 2, 4 and 1 plus Allied 1. The 1728 observer saw inspection only. Reloading that client left the host draft intact. After play both saw all three in Atlanta, Allied 1's arrival and hand sizes of five, six and four respectively.

## Driving without passengers

Remove Agent 1's Transport Crew, give them the Atlanta Army Doctor and the last Symptom. At both sizes, aim Drive or ferry at New York with the keyboard. Confirmation showed zero gained and two short. Spending the action at 1728 logged the shortfall. Undo restored the turn. Atlanta showed Return all by map at 1440 and list at 1728. At 1440, spending the action returned the card and Undo restored the six-card hand and four actions. Toronto by map still moved immediately at both sizes.

Compared the engine preview with actual dispatch for all seven actions in scratch copies. Drive, commercial, unrecorded, Clinic Planner, Cargo Pilot and Visa gained one with one available. Coordinator moved Agent 2 and correctly returned one. Flight payments can only use City cards and these Events spend an Event. A doctor's return makes cards available to subsequent travelers. The logic test covers Red Army Doctor between two gains and compares hand changes after play. No added projection fields or future card names.

## Motion handoff

Zero new bindings and zero cues. Event selection and order confirmation update existing text in place. Aimed drives with an actual return or a Symptom demand now stop at the existing Spend button. Back, Escape and Clear leave the pawn and cards in place. On acceptance, pawns and carried teams move from their cities to the destination, the Event leaves the hand for discard and Symptoms travel between supply and hand. Legal Undo restores the prior positions. No new transfer or interruption path.

All six checks passed including 223 tests. The seven-action comparison used the engine. Browser checks concentrated on drives, Airlift and Weekend Rendezvous. No screen reader, separate seated guest or frame-by-frame motion audit.

## Exact returns · follow-up on 8421de8a

The built Table showed “Return all Symptoms” for a two-card drive and Weekend Rendezvous. With the correction, both the order and Event footer count the cards in the existing arrival forecast. No binding, cue, payment or travel change. The motion handoff above still applies.

Used private seed 42 copies of the lab above in Table first, then One screen at 1440×932 with motion and 1728×1117 with reduced motion. Document heights matched. For individual trips give the Atlanta contact to the traveler and remove the driver's Transport Crew. At 1440, drive and Airlift each showed “Return 1 Symptom on arrival.” At 1728 each showed two. Spent the action, undid it and played Airlift. The log named the returned cards. With neither traveler holding a Symptom, both Event previews omitted the return. Escape left the Event in hand and the Atlanta drive moved immediately.

For the group, only Agent 2 has the Atlanta contact. Leave one Symptom in supply. In Table with two to return, selecting 2, 4, 1 gave returns of two, then gains of two and one. Toggle 2 off and on. The two gains fell to one and zero, short one and two, before the return of two.

- At 1440 in One screen, start Agent 4 with Bogotá and six Symptoms. Played the latter order. Agent 4 had 8/7, seven locked cards and only Bogotá available. Chose Bogotá and pressed Enter on Confirm. The log recorded the discard and control returned to Agent 1.
- At 1728 with one to return, played 2, 4, 1. Agent 2 returned Memory Loss. Agent 4 gained Persistent Headache and Memory Loss. Agent 1 gained none, short two. Focus returned to Drive or ferry.

The recording coverage CLI verified both commands in the discard copy and the single Event in the other. All six checks passed with 223 tests. These were single-screen rehearsals with no new network or frame timing coverage.
