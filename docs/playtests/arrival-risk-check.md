# Reading a destination before moving

Campaign spoilers · B02–04, C06–07, C09, E04, E06–07 · December 13, 2026. Built from `2f638e8f` with this change. Used Table & Turns and Events first, then imported synthetic backups on One screen and a local shared table in separate Chrome profiles. No earned save.

## Repeat the position

Start [Lab 4](action-check.md) with three seats and seed 42. Move Washington’s Incident to New York. Put three agents and three cubes there and one cube in Atlanta. Balance supplies. Both cities start contaminated. Keep Authorities Watching on the Allied alias for the first drive.

On the original build Drive or ferry listed the agents, surveillance and No Neutralize but omitted all four cubes. Selecting New York warned of two Symptoms. The confirmation had one literal middot before the eye and a line break in Chrome’s extracted text. I could not reproduce two literal separators. The revised confirmation groups each symbol and count with spacing.

For the passenger run use the Neutral alias with only Authorities Watching, move Neutral 1 and Soviet 1 to Washington beside Allied 1, and put Pursuit in New York, Johannesburg, Leopoldville and San Francisco. Reduce stock by four. For the shared run swap Agent 2’s London with Airlift from the deck. These starts passed `violations`.

## Public counts and consequences

- The Prologue showed neither cubes nor Pursuit. With Toronto and Atlanta cleared of contamination and the active liabilities removed, driving to Toronto cost one action with no warning. Atlanta showed one cube and one Symptom on confirmation. Commercial flight to New York kept the reveal-and-keep cost, three cubes, the Incident warning and two Symptoms.
- With Army Doctor assigned to New York the three cubes stayed visible. The drive went straight through with five cards still in hand. In separate Lab 4 copies give the active Allied alias only Symptomatic, discard the other seats’ City cards and divide reserve Symptoms between them. With two, one and zero left, the same three cubes yielded warnings for two, one and then no Symptoms. Only the first showed No Neutralize. The empty reserve drive left five cards.
- Unrecorded flight kept Discard Washington, all 47 destinations and one Incident warning. Tab from Cancel, type `new` and press Enter. The list and keyboard readout both included three agents, one surveillance, three cubes and Pursuit. No Neutralize remained on the list and the confirmation named Authorities Watching. Pointer hover and keyboard focus kept the counts legible.
- Drive team showed one Pursuit in New York without pawn hazards. Neutral 1 went directly and left it in place. Allied 1 required confirmation, removed it and left three actions. Undo restored the marker. On Drive or ferry, selecting Neutral 1 alone offered no removal. Adding Allied 1 showed one removal alongside the two-Symptom warning. Committing on One screen moved both teams with the pawn and took the hand from five to seven. In [crowded December](crowded-check.md) both Allied 1 as passenger and Drive team to San Francisco identified the last token and objective completion.
- In Events with All pieces out, Airlift offered 47 cities including one, two and three cubes. In Lab 4 the Airlift summary showed the selected pawn’s city facts once the list closed. Reopening focused the selected city without repeating its warning in the footer. Airlifting Allied 1 omitted pawn hazards. With Agent 3 in New York and Weekend Rendezvous dealt to Agent 1, the city stayed visible beside the selected travelers and the footer named Agent 1 with Allied 1.
- In the shared run the host claimed Agent 1 and approved Agent 2. Enter on the guest’s off-turn Drive opened no order. Agent 2 could Airlift themselves to New York during Agent 1’s turn. Both seats showed New York, 6/7 and four actions after the Event and two gains. The host then drove Allied 1 there. Both logs reported removal and three actions remained. The host’s next list and the guest’s map readout kept the cubes and dropped Pursuit.

## Fit and motion

At 1440×932 and 1728×1117, the 47-city order with Pursuit cleared the top of the New York keyboard readout by 21 and 25 CSS pixels in debug and 43 and 51 on One screen, rounded. No overflowing city buttons or document scroll in these checks. The Events workbench had 15 and 18 pixels above and below the Airlift controls. Checked reduced motion at the larger size and ordinary motion at the smaller size.

No new input, motion binding or cue. The existing order and Event choices carry the facts. Cancel returns without movement. On commit the pawn and selected vans travel from Washington to New York and the removed marker returns to supply. Undo of the team move restored Washington and the marker. No screen reader, WAN or frame-by-frame animation audit.

Passed `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (202 passed) and `bun run build`. The build retained its chunk-size warning.

## Team Events after review

Reproduced the Neon finding on `1f591d18`. In Events at seed 42, moving Allied 1 from Washington by Airlift or Scramble Teams omitted London’s Pursuit marker until selection. After the fix, London showed one token in both lists. Choosing it still previewed the last removal. Playing Scramble Teams completed Hunt Down the Soviet Exporter and opened Debrief 101.

In a fresh Lab 4 copy, set the same four Pursuit markers, add three cubes in New York, balance stock and exchange Washington and London for Scramble Teams and Airlift respectively. The position passed `violations`. At both sizes on One screen and a shared table, Airlift showed all four markers among 47 cities. Scramble Teams showed New York and San Francisco among 17. Neither showed pawn hazards. No button overflow or document scroll after resize settled.

On One screen, canceled Airlift and confirmed Scramble Teams by keyboard. In the room, the guest played Airlift on Allied 1 while the host was choosing that team’s route for Scramble Teams. Both logs showed the New York removal. The host had to choose again from the updated origins. All six checks passed again with 202 tests.
