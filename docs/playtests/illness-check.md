# Symptoms, Relapse and Incidents at the table

**Campaign spoilers · December 12, 2026 · `af44a92` · E08–12, P08, V03.** The built game awarded and returned all 12 named Symptoms, resolved Relapse on a deal and a draw, and applied all four Incident families. These are controlled forks, separate from earned play.

## Finding for the lead

**An empty reserve gives a false warning about the next action.** At 1440, give Agents 1, 3 and 4 four Symptoms each. Add [Symptomatic](../game/records/tile/4d73f8.md) to Agent 2’s Allied alias. Contaminate Toronto, keeping its three cubes and one agent. Drive or ferry showed “Toronto No Neutralize” and “Gain 2 symptoms on arrival.” I drove there, gained zero and immediately neutralized the agent. At 1728 without the liability, the same promised two yielded zero, with no shortage in the log and Undo available.

[Rule H](../game/rules/rulebook.md#disease-cubes-h) leaves exhaustion open. The [entry forecast](../../packages/game/src/helpers.ts#L600) counts hazards even when [the reserve](../../packages/game/src/helpers.ts#L454) cannot pay. That count also feeds [Neutralize](../../packages/game/src/actions.ts#L274). Show the actual available quantity and use it for the restriction. The stocked control below correctly required treatment.

## Reproduce

Run `bun run build` and `API_PORT=42473 bun run start` on a free private port. I used [Chrome](../../scripts/interaction-harness.ts) with fresh profiles, reduced motion, 1440×932 and 1728×1117 (widths below). At 1440 in Debug → Table & Turns, four people, seed 42, October, Full view, I drove Agent 2 from Washington to Toronto. Three cubes gave one Mild Paralysis. Get treatment required a safehouse. This debug pass is outside the counts.

Unless specified, clone [table()](../../apps/ui/src/routes/debug/events/fixture.ts) for each start. Balance supplies against placements. Use `giveSymptomCard` for preloaded cards and `removePlayerDeckCard` when moving cards into hands. Keep Actions or use `stagePhase` for `playing.draw` or `playing.threat` (two left, zero drawn). Start a fresh [recording](../../packages/game/src/record.ts) with `save = toSave(world)` then `save.record = createRecording(structuredClone(save))`. Import through Home → Continue → Import a backup → One screen. For both shared runs use Host online, claim Agent 2 at 1440 and approve a separate 1728 guest for Agent 1. Seats 3 and 4 start away.

## Locked hands and removal

[04-04](../game/records/legacy/04-04.md) through [04-15](../game/records/legacy/04-15.md) all count toward the limit and forbid discarding for overflow. In six independent starts rotate the reserve left by the indicated offset. Give Agent 2 Khartoum, Cairo, Kiev and São Paulo from the deck. Add a safehouse and Contamination to Toronto. Drive there and spend one action. Each time both [H and J](../game/rules/rulebook.md#contamination-stickers-j) applied even inside the house.

| Width | Offset | First gain | Second gain |
| --- | ---: | --- | --- |
| 1440 | 0 | Mild Paralysis | Difficulty Breathing |
| 1440 | 2 | Lack of Coordination | Slurred Speech |
| 1440 | 4 | Tremors | Slow Response Time |
| 1728 | 6 | Tingling Limbs | Blurred Vision |
| 1728 | 8 | Memory Loss | Weakness |
| 1728 | 10 | Persistent Headache | Radiating Back Pain |

In all six, both cards said Cannot discard at 8/7. List discards offered the six Cities. Discard Warsaw → [Get treatment](../game/rules/rulebook.md#get-treatment-o) offered both names. I returned the second, then the first for one action each. Five Cities, one action and all 12 Symptoms in reserve remained. At offset zero another treatment required a Symptom in hand.

| Other one-screen starts | Result |
| --- | --- |
| 1728 · offset zero plus Symptomatic | Both the Toronto preview and the Neutralize slip named the block. Discarding Warsaw left it in force. Returning Mild Paralysis lifted it. Neutralize removed Toronto’s agent with Difficulty Breathing still held. |
| 1440 · remove Toronto’s cubes, keep exposure, no house | Without Contamination, drive gained nothing. With it, the preview and log agreed on one gain, Mild Paralysis. |
| 1728 · discard Agent 2’s starting Cities, give seven Symptoms, contaminate Toronto | Entered with only locked cards, gained two more and continued at nine without a discard prompt. Drove back to Washington. All nine names appeared under treatment. Returned Memory Loss and Blurred Vision, reaching seven at zero actions. Another open H case. |
| 1728 · Agent 2 Soviet in Warsaw holding the first pair. One cube and Contamination in Moscow | Unrecorded flight paid Warsaw. [Red Army Doctor](../game/records/tile/a1a9f2.md) plus a live [Army Doctor](../game/records/tile/040160.md) there returned both once and prevented both gains. Neither earned individual credit. With First Assistant and the contact deceased, the first pair stayed and the second joined it. See [single protections](equipped-check.md#independent-one-screen-forks). |
| 1440 · [Lab 9](../../packages/game/src/playtest.ts#L2072), seed 42, three Agents, set Agent 2 active, add [Incautious](../game/records/tile/d06bb8.md) and give Agent 3 Difficulty Breathing | Disrupt Atlanta gave Agent 2 Lack of Coordination and Slurred Speech alongside Mild Paralysis. [206](../game/records/debrief/206.md) offered Keep all and four named returns. Agent 2 chose Agent 3’s card. Resumed the pending unused Infection tear and pressed Enter twice. Agent 3 had only Cities, Agent 2 kept all three Symptoms and three actions. |

## Relapse and ownership

- **Shared draw.** Set `campaign.relapseInDeck`, register `relapse-09-11` as a Relapse, prepend it to the deck and increment the first pile size. Give black one Chronic Infection and green two. Move the four Cities above to Agent 1 and Santiago to Agent 2. Both saw [Relapse](../game/records/legacy/09-11.md) faceup on the first draw with unchanged hands. Only the host could turn Asia. The log showed the launch, then two Symptoms for Agent 1 and four for Agent 2 in reserve order. The host waited. The guest reloaded at 8/7, saw only six legal discards and discarded Cairo. Both saw the host resume Turn 1 and draw Atlanta, one agent, one Threat left. Player discard showed Cairo, Asia, Relapse. No extra Player draw.
- **1440 · zero stickers.** Same pair without hand additions or chronic marks. The log recorded one Relapse and no gains. All 12 stayed in reserve.
- **1728 · setup.** Use [createSeatedCampaign](../../packages/game/src/scenarios.ts) with four seats and seed 42, begin January, use `advanceThroughMonth` with decline until October, start and take the lead’s first option through opening Threats. At `setup.events` enable Relapse, set black to three chronic stickers and `campaign.rng.state` to 5. Shuffle and deal with the ten default Events. Relapse topped discard. Agent 1 held six locked Symptoms plus Saigon and Mexico City. Only those two Cities were offered. Discarding Saigon opened identity selection. [September](autumn-check.md) covers acquisition.

## Fourth agents and bottom cards

Set Atlanta to three agents and turn its City card from the top. Move the named cards from deck or discard to the bottom in **draw order** (first drawn at the array end). Set `threatStrataSizes` to one pile of the new deck length. Inspect the full log after settlement. [Atlanta’s own Asia text](../game/records/threat/atlanta.md) did not run.

**1440 · repeated chain.** Put three agents in New York, zero in Toronto, one existing Incident in each and a house in Toronto. The map ended with three Incident tokens apiece at Atlanta and New York, one at Toronto. Toronto gained two agents. The log distinguished all three sources below. Threats fell 40 → 36. Atlanta topped discard and Game End listed three cards. The supply showed zero and warned that another Incident or Outbreak ends the mission.

| New token locations | Bottom card and effect |
| --- | --- |
| Atlanta | [Bogotá](../game/records/threat/bogota.md) · Sleeper Cells targeted Atlanta, New York and Toronto once each. |
| Atlanta + New York | [Paris](../game/records/threat/paris.md) · Sleeper Cells targeted those same three cities again. |
| Atlanta + New York | [Peking](../game/records/threat/peking.md) · Safehouse Compromised offered Washington or Toronto. Removed Washington. The log said it returns next setup. |

- **Shared repeat.** The guest read the same three bottom cards and proposed Toronto. Even with both people agreed, two away seats held the vote open. The guest approved the host covering each away seat. That reset the votes. The guest proposed Toronto again and the host agreed once for three seats. The guest log showed one removal. Only the host had the next Threat draw. In a separate 1440 solo fork with Peking first, Toronto also came off directly after confirmation.
- **1728 · one fewer token.** Add an existing Incident in Lima. The report counted four new Incidents and stopped at 0/3 for no token in New York. Atlanta reached three, New York two. Inspection showed Bogotá then Paris, no Peking draw.
- **1728 · [New York](../game/records/threat/new-york.md), Recognized.** Put seats 1–4 in Atlanta, Washington, Lima and Paris with the first two active pips clear and unscratched. Agent 1 scratched twice, first for Atlanta and then for New York’s regional effect. Agent 3 scratched once for New York. The house protected Agent 2 and Paris lay outside both regions.
- **1728 · [Washington](../game/records/threat/washington.md), Teams Compromised.** Put Allied 1 in London, Neutral 1 in Lima, Allied 2 in a Toronto house and Soviet 1 in Moscow, surveillance 2/1/2/0. The log named both teams recalled directly to Washington from London and Lima. Toronto and Moscow kept theirs.
- **1440 · Toronto Infection** (`inf-toronto-17`). The log named Atlanta’s fourth agent, Toronto and “Infection, no incident effect”. The card went to Game End. Toronto kept three cubes without an Outbreak. See the [48-face audit and Rule Y question](threat-check.md#command-evidence-beyond-the-table).

## Verification boundary

Table menu → Download backup, then [`./scripts/recording-coverage.ts --json <backup>`](../../scripts/recording-coverage.ts) separately per file. **25/25 matched, 59/59 commands verified, 84/84 initial and subsequent frames passed `violations`.** Two host downloads account for six commands. The other 23 came from One screen. The first section’s two empty-reserve cases count. The 51 Symptom cues cover 33 gains and 18 returns. All 12 names appeared in both retained buckets. Three Relapse triggers include the zero-gain control. Twelve Incident cues include repeated waves and the Infection exception. The registry counts affected commands per ID, so the two Sleeper cards in one draw count once.

**Command probes only.** On the six recorded overflow frames [reject](../../packages/game/src/engine.ts) refused all 12 forced Symptom discards. In each fork it also refused treating Cairo and resubmitting the already returned second card. Agent 1 could not take either Player draw or the Threat draw in the shared Relapse sequence. Agent 2 could not answer Agent 1’s hand limit there or on the deal. Naming Agent 2 for Agent 3’s card failed at 206. These probes contributed no recorded commands.

All six root checks passed, including 183 tests and a build with a chunk size warning. No document scroll in sampled views. No campaign reachability, historical results, exhaustive motion or unseen combinations claimed. The [earlier draw matrix](threat-check.md) covers deferred overflow after Escalation, Outbreak chains and cleanup.

## Integrated follow-up

The empty-reserve issue above describes the original build. The [short reserve rehearsal](threat-check.md#short-symptom-reserve) checks the fix in `0a3e973` with zero, one and two cards left. The earlier evidence remains for comparison.

## Incautious with a short reserve

At `3fc807ea` the Disrupt trial confirmation still promised two Symptoms at Atlanta with one or none in reserve. I staged the three-seat Lab 4 start with seed 42. Removed the existing liabilities, gave black Allied Incautious, discarded the other seats’ City cards, then alternated the remaining Symptoms between them to reach each count. The three saves passed the world invariants and import. The table still offered the disruption at all three counts.

After the correction, Table & Turns at 1440×932 showed an empty reserve and left the five cards intact through the debrief. At 1728×1117 it said the last Symptom would be gained and Radiating Back Pain became the sixth card. I switched widths and repeated both through One screen. The offer with two available retained the two-card warning. This changes the cost preview only.
