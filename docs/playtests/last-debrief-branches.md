# The last debrief from a short Player deck

December 13 · `5beb6278` · H05 H06 H08 D05 D06 M12C M12S · Campaign spoilers

Both private tables failed on the draw with one objective complete. The CIA table went straight from its report to the Legacy deck. The Sabik table opened 14 and 19 by agreement and set aside six units. **December stayed blank through the reading of 12-06.** Continue crossed it out and offered a single tear of all three objectives. Both tables finished without a second game or spending.

## Reproduce the starts

Use [createMilestoneScenario](../../packages/game/src/scenarios.ts) with `december-cia` and `december-sabik`, two players, seed 42. On structured clones of the two worlds, keep attempt 1, turn 1 and the original action stack.

- Mark only the first objective completed. Set CIA funding to 6 and Sabik to 9. Remove 14 and 19 from openedDoors and their door readings. Set door14State to unopened. Both start with door19BonusPending false.
- Put one Incident in Algiers, increment stats.incidents and subtract one incidentOutbreakTokens from supplies. Move the first Infection in Threat discard, inf-algiers-1, to Game End.
- Append all but the last Player card to Player discard in deck order. Leave city:algiers and a single pile with size 1, zero Escalations and zero Satellites. Both saves round-tripped through toSave and parseSave with zero violations. No result was staged.

Run `bun run start` after build. I used Chrome on the worktree server, with external lookups blocked and local WebRTC candidates enabled. First I exercised Table & Turns at 1440×932 reduced motion for CIA and 1728×1117 ordinary motion for Sabik. A zero-Incident pass covered both reports and the direct and briefcase paths to the next draw. I repeated through the report and its next control with the Algiers Incident above. Both showed +1 surveillance.

For each live run I used fresh contexts at both sizes. Ada on the smaller display used Continue → Import a backup → Host online with a password and requested Agent 1. Bo joined by code on the larger display and requested Agent 2. Ada approved. An initial connection attempt with masked local addresses stalled before the game. I restarted Chrome with WebRtcHideLocalIpsWithMdns disabled for the isolated runs.

## From play to the last draw

Agent 1 on CIA and Agent 2 on Sabik saw the short-deck warning. End actions → confirm with four left → Cannot draw 2 Player cards → End mission. Both seats saw **Mission ended**, the exhausted Player deck, 1 of 3 complete, two unresolved and one Incident. Ada voted Begin debrief. Bo saw her choice and confirmed. CIA read 179 then 117. Sabik read 117 then 129.

On this earlier build both reports showed FAILING, Steal the MEDUSA Genome complete and carrying over, the other two failed, Standing orders · Repeat December, Algiers +1 surveillance and one Infection set aside. [The later December correction](seaside.md#orders-before-the-last-card) removed the carry-over and retry instructions. Bo reloaded the CIA tally and returned to Continue. Calendar and statistics showed attempt 1 failing and 6 → 8 on CIA, 9 → 10 on Sabik. The reports showed **6 + 2 = 8** and **9 + 2 = 11 · capped at 10** respectively.

On CIA, Continue offered Draw card immediately. On Sabik, Bo peeled 14. Ada filed the New Zealand briefcase from Table. After the instructions Ada selected Open and confirmed. Bo reloaded and still saw Ada marked Open and himself waiting. He selected Open and confirmed separately. Only then did both see sealed 19. Ada peeled it. Both saw Cash & opals · +6 units, Set aside. Reloading the host returned both to Put away. Filing exposed the printed Spend Budget award. Continue offered Draw card. There was no counter-surveillance placement.

I inspected both rendered month strips at the reports, during the Sabik award and on each 12-06. All showed eleven crosses. The original and sealed instructions ruled out a repeat and spending. Ada continued. Both strips now had twelve crosses. Bo reloaded at each intact stack. His first Enter armed only his own tear. The second destroyed the stack and returned focus to Draw card. Bo drew 12-07. CIA continued through 247 and 249, Sabik through 244 and 251. Both reached 12-08, Annual Review, 240 and the end of the deck. The genome added 25. Four contaminated cities on CIA and three on Sabik accounted for the ten-point difference.

## Export and playback

I downloaded both finished backups, then used Save and leave → Replays → Step forward through 12-07 and End. CIA playback used 1440×932, Sabik 1728×1117. Positions include the resting and destroyed views of the same stack.

| Reel | Loss | Tally | 12-06 | Stack | Destroyed | Next draw | 12-07 | End |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CIA | 2 | 5 | 7 | 8 | 9 | 10 | 11 | 20/20 · −665 |
| Sabik | 2 | 5 | 16 | 17 | 18 | 19 | 20 | 29/29 · −655 |

Sabik showed sealed 14 at 6, the choice at 10, sealed 19 at 11, the award at 12 and its reading at 14. The replay stacks showed Observing. The room ballots resolved to these exact recorded commands, in order.

```json
{
  "cia": [
    {"type":"END_ACTIONS","player":"p1"},
    {"type":"DRAW_PLAYER_CARDS","player":"p1","reveal":1},
    {"type":"CONTINUE","player":"p2"}
  ],
  "sabik": [
    {"type":"END_ACTIONS","player":"p2"},
    {"type":"DRAW_PLAYER_CARDS","player":"p2","reveal":1},
    {"type":"CONTINUE","player":"p2"},
    {"type":"DECIDE","player":"p2","answer":{"t":"door14-briefcase","choice":"open"}}
  ]
}
```

[Command replay](../../packages/game/src/record.ts) matched each downloaded world by Bun.deepEquals with zero violations. Both ended at 23 results with Algiers surveillance 2 → 3, Game End empty, one Infection retained in reserve per the Step 4 log, no upkeep, no replay objectives and no pending bonus. CIA kept 14 unopened. Sabik retained opened-19.

On disposable copies I removed only the world.game.objectiveRetirement patch from step 3. [loadReplay](../../apps/ui/src/lib/session/replay.ts) kept the [historical order](shared-december-check.md#playback-boundaries) with the stack at 6 and destruction at 7, before the CIA draw or sealed 14. The readings of 12-06 moved to 9 and 18 respectively. Neither had another tear. Command replay matched the last stored frame of each simulated older recording. These controls used the pinned source, without archived saves.

No document overflow at sampled live stops. These are synthetic last turns. The genome, Incident and short deck were staged. I did not assess audio, every animation frame, external connectivity or a continuous campaign. All six root checks passed, including 223 tests. Build warned about chunk size.
