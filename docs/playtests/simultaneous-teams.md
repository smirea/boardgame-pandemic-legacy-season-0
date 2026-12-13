# January · Question Soviet Scientists

C05, E04, M01. December 13, 2026. Staged on base `7855eb70` with three seats, January turn 1, seed 42. No campaign saves used.

[Card 01-03](../game/records/legacy/01-03.md) names Santiago and São Paulo in the same action. [Teams](../game/records/rulebook.md#teams) must match the city’s affiliation. [Acquire targets](../game/records/rulebook.md#acquire-targets) checks their current positions. The two cities are Neutral. The [Incident rule](../game/records/rulebook.md#L644) files the Threat card in Game End. The objective still names the city.

Before the change, hovering Acquire targets with São Paulo covered named only Santiago for this objective. The new refusal and objective inspection share the requirement and current shortfall. Inspection also explains Game End. The existing field note and map still show the individual counts.

## Built UI

Used Chrome at 1440×932 and 1728×1117, normal motion and 1× speed. Each staged backup placed the São Paulo Threat card in Game End and passed the engine invariants. Document dimensions matched each viewport during inspection.

- **Table & Turns.** Imported isolated backups through the staging menu. With no teams, both cities needed a team. With only São Paulo or only Santiago covered, the slip named both and singled out the other city. With both covered, Acquire targets offered Question Soviet Scientists for one action. With only a Neutral team in Bangkok, Find Agent Sabik offered a gamble on 1 of 11 possible cities with the miss warning. The Scientists remained at 0/1 in both cities.
- **Continue → One screen.** Drove Neutral 1 from São Paulo through Bogotá and Lima to Santiago. The shortfall changed from Santiago to both cities to São Paulo. Arrival in Santiago left São Paulo at 0/1.
- **Continue → Host online.** In an isolated room the 1440 host took seat 2 and approved the 1728 peer for seat 1. Both saw Santiago short. Left Neutral 1 in São Paulo and drove Neutral 2 from Lima to Santiago. Both inspections showed two checked 1/1 counts. Spending one action took both clients to the same scientists’ debrief (147).

Separate engine probes kept the Washington restriction first, restored the city refusal when ignored, and counted no Soviet team in Santiago. Changed the face-down card ID in a private projection probe and saw identical objective views. No control, movement, timing, restore or interruption behavior changed. Drive team follows its existing route and the slips read the current positions on inspection.

All six repository checks passed, including 244 tests.

## Review follow-up

With tutorials enabled, Chrome showed an Allied symbol on the second, unqualified “team” after the Neutral van. Changed the shortfall to “still needs one” or “Both cities still need one.” Reopened the built objective at both sizes with neither city covered in Table & Turns, Santiago covered in One screen and São Paulo covered in a hosted room. The rendered requirement showed only the Neutral affiliation in all six inspections, with no document overflow.
