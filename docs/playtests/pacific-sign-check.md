# Pacific crossings and city markers

C03, C07, C08, V02, V04 · December 13, 2026 · Prologue, October and December spoilers

Built from `de99248c` with Bun. Used a disposable Chrome profile on a private local server. Started with Table & Turns, then imported fresh recordings through Continue → One screen. No campaign history or connected room.

## Reproduce

- Four seats, seed 42, December CIA crowded. Return to table, F8, move off the map. At 1440×932 the two Los Angeles portraits covered the last part of the Saigon sign near (57, 325). Repeated at 1728×1117.
- In a four-seat Prologue play copy at 42, set seat 2's location to San Francisco before creating the recording. Drive or ferry to Tokyo and spend one action. Green covered San Francisco near (1090, 266) at 1440. Repeated at 1728. At 1440, starting in Los Angeles also obscured the Saigon sign with Green alone. After the ferry to Sydney the same head covered Los Angeles.
- For the October approximation, use October play, three seats, seed 42. Put one pawn each in Karachi, Washington and Novosibirsk, no teams. Karachi has three agents, Intensity 2 exposure, no surveillance or safehouse. Washington has a permanent safehouse and Pursuit, no agents. Clear cubes in both, balance supplies. Before the change both groups sat beyond their city names. This is a staged position, separate from the October attempt.

## In the build

The opened stands span the paper margin. The two westbound signs above the calendar, the eastbound one above Tokyo and the return below Sydney now print both ends and the direction. The Los Angeles and Saigon departures still follow their printed lines. Route geometry, target coordinates, camera, pawn poses and travel controls are unchanged.

- In full-view Table, staged one through four pawns at each of San Francisco, Los Angeles, Tokyo, Saigon and Sydney. Used Prologue with ordinary motion at 1440 and December CIA with reduced motion at 1728. Checked the six signs at rest and pointed at the groups, including expanded stands and name callouts. The existing expanded portraits can temporarily cover nearby city text. Moving away restores the resting view.
- Clicked Allied 1 in Los Angeles on the CIA board and in San Francisco on the Sabik board. Drive team named each origin. On the CIA board aimed at Sydney with the keyboard, resized 1728 → 1440 and pressed Enter. The marked city and its Control Center stayed selected. Separately checked one, two and three vans at each of 48 cities with two pawns, two agents and a permanent safehouse. All 288 centers were nearest their own city.
- In One screen, hovered the agents and Pursuit at both widths. Each now sits to the right of its medallion. The readouts named Karachi with three agents and Washington with Pursuit. Checked the gap to Delhi and New York.
- Used pointer and keyboard to take the two ferries in Table and One screen. Each spent one action. Sampled the projected Player deck width on animation frames for 1.75 seconds from confirmation. Both clients showed the same widths in CSS pixels. No document overflow in those samples or at the settled sizes.

| Crossing | 1440×932 | 1728×1117 |
| --- | --- | --- |
| San Francisco to Tokyo | 69.77 → 71.37 → 69.77 | Reduced, steady at 83.73 |
| Los Angeles to Sydney | Reduced, steady at 69.77 | 83.73 → 85.61 → 83.73 |

The existing ferry moved between the two portrait positions and settled back to Green. Sampled intermediate frames, Undo after arrival and Undo during the Sydney crossing. Wait for return travel to finish after the action count returns to four. No additional motion or input path.

Passed `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (206 passed) and `bun run build` (chunk size warning). This covers the staged groups and sampled moves, not every cargo combination or camera pose.

## Review corrections after `fef2ad01`

- The first pass gave the safehouse the same preference as the threats placed after it. That pushed Los Angeles agents below the name in December Sabik and Pursuit below Washington with three pawns. Restricted the preference to agents and Pursuit. Checked both widths with the Sabik start and with all three October pawns moved to Washington. Both threats sat beside their own medallion. Rechecked the original single-pawn October positions at 1440.
- Moved the Sydney return sign 14 sheet units inland. In the December CIA copy move seat 1 to San Francisco and return Toronto from that hand to the bottom of the Player deck. Drive to Los Angeles. The new Symptom fits the seventh slot and keeps the long Orders list visible. In Table and One screen at both sizes the turn continued with three actions. In the sampled One screen frames the last letter stayed clear of Orders through the westward lean and return.
- The first 1440 sweep missed several portrait hit areas. Repeated all 20 Prologue placements at 1440, confirming each surname callout and looking at the expanded groups. All six signs remained clear. The earlier reduced-motion 1728 sweep showed the expanded groups on the crowded board. All six root checks passed again with 206 tests.

## Integrated check after `7895d7b1`

The first integrated check left all six names visible but the letters were small. I enlarged their printed type from 12 to 20 map units and separated the Tokyo, Sydney-bound and Saigon route text from nearby print. The four-person December CIA crowd, the crossing from San Francisco to Tokyo in Table and Los Angeles to Sydney in One screen all retained their labels at rest. I repeated the crossings after the spacing change and undid the Sydney voyage. In the October approximation above the three agents and Pursuit marker sit beside their respective medallions. In a second rehearsal with the fixture’s original two surveillance and no exposure, Karachi’s agents instead sit below the name. They stay above Bombay and to the right of Riyadh. These were staged runs at both laptop sizes, all with zero document overflow. I did not repeat every transient hover in this pass.
