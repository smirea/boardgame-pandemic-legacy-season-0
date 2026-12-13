# A shared first failure in December

December 13 · `bc7cceab` · H05 H08 B04 D05 D06 M12C M12S V04 · Campaign spoilers

This run preceded the [revised December report](seaside.md#orders-before-the-last-card). Both pairs then saw **Repeat December** through the tally. On both maps December stayed blank while the players read 12-06. Continuing from that card crossed out December and offered one tear of all three objectives. Neither table got a second game or a budget step.

## Staging and seats

Use two seats, seed 42 and the [December milestones](../../packages/game/src/scenarios.ts). Mark the first objective completed, leave the others active and set funding to 9. Remove 14 and 19 from opened doors and their door readings. Set door14State to unopened. Move the first Infection in Threat discard (Algiers) to Game End. End with Player deck exhausted and stage over. Both saves parsed with zero violations. The deck still has cards. This stages the result, without testing exhaustion itself.

I ran the built app with `bun run start` on the worktree port. First I imported CIA at 1440×932 and Sabik at 1728×1117 in Table & Turns. Return to table, Begin debrief and two readings led to the calculations below and then sealed Pocket 14.

I imported the original copies again through Continue → Import a backup → Host online. Two fresh Chrome contexts joined the same password-protected WebRTC room for each run. Ada played Agent 1 at 1440×932 with reduced motion and local mute. Bo played Agent 2 at 1728×1117 with ordinary motion and sound enabled. Ada hosted CIA and Bo hosted Sabik. Each host took one away seat and approved the other person's request.

## Live sequence

Both people agreed to begin debrief. On CIA they heard from Sabik and then read about the balloons. On Sabik the balloons came first, then Cooper's death. Both reports showed FAILING, Steal the MEDUSA Genome complete and carrying over, two failed objectives, **Funding 9 + 2 = 11 · capped at 10**, **Standing orders · Repeat December** and one Infection card set aside. Inspect board showed eleven crosses on the actual month strip on both displays. Continue offered the sealed pocket marked for funding above ten. Peeling delivered the New Zealand briefcase to Table. Put away led to the printed choices.

- **CIA.** Ada confirmed Set aside and Bo confirmed Open. Both names and opposing choices remained visible after Bo reloaded. Neither pocket opened. Bo agreed with Ada and the next control was Draw card. No reward or tear intervened.
- **Sabik.** Both selected Blow up. Bo confirmed first. Ada still had a local confirmation and could see Bo's vote. Her matching confirmation led to sealed Pocket 24. Peeling revealed equipment for Table and six stickers for Board. Filing and reading the insert led to Choose city with six left.
- **Placements.** Ada proposed Algiers and Bo proposed Baghdad. The count stayed at six. Bo agreed to Algiers. For the remaining five, Bo chose from List destinations and Ada agreed. The confirmation showed the starting level and both logs showed the result for each city. Surveillance fell in Algiers 2 → 1, Baghdad 1 → 0, Bangkok 1 → 0, Bogotá 3 → 2, Bombay 1 → 0 and New York 1 → 0. Ada reloaded after Bombay. Both still had one left and eleven crosses. Calendar and statistics showed attempt 1 failing, funding 9 → 10 and 23 missions. New York led to Draw card.

On each branch the draw disclosed the exception to retry and spending. I inspected both maps during that reading and again at the tear. The count changed from eleven to twelve only after Continue. On CIA returning from inspection focused Inspect board. Three Tabs reached Tear 3 objectives. The first Enter armed it only for Bo. The second left Draw card focused for him. On Sabik Bo reloaded at the tear, regained focus on the intact stack and pressed Enter twice. Both followed the next draw through 12-07, the closing debriefs, Annual Review and the end of the deck. During Sabik cleanup the ordinary-motion screen showed Algiers going to reserve. The final books showed −665 on CIA and −655 on Sabik, including +25 for the genome and respectively four and three contaminated cities.

## Playback boundaries

Each host used Save and leave → Replays. I used the position slider, Step forward, Inspect board and End. These are displayed positions, including the separate resting and destroyed views of the same stack.

| Recording | Tally | 12-06, eleven crosses | Stack, twelve crosses | Destroyed | Next draw | End |
| --- | --- | --- | --- | --- | --- | --- |
| CIA, set aside | 3 | 10 | 11 | 12 | 13 | 23/23 · −665 |
| Sabik, blow up | 3 | 20 | 21 | 22 | 23 | 33/33 · −655 |

CIA at 9 showed the case left unopened. Sabik at 12 showed the six-sticker instruction and at 18 the log still ended with Bombay. Neither replay offered a live tear.

For [the older order](december-funding-check.md#retiring-the-last-objectives) I used the game sources from `d9ad9029` on disposable copies of the same two starts. I recorded CONTINUE and DECIDE to open the case, then imported each recording as a pending replay in a separate training backup. On the current build both older reels showed the tally at 3, the stack at 4 with December blank, destruction at 5 and sealed 14 at 6. Position 12 showed cash and opals with six units set aside. The map still had eleven crosses at 12-06 (16). Position 17 had twelve and the next draw, without a second tear. End showed 27/27 and the corresponding scores above. These were newly generated historical controls. No earned data was used.

## Opening shortage and limits

I repeated the [one-agent opening](short-supplies.md#opening-save-boundary) in built Table and One screen at both sizes. Start two-seat training at seed 42. Before the first reveal distribute agents outside Moscow up to three per city until one remains. Reveal threat at nine left logged **Moscow · +1 agent** followed by the empty supply reason. Both stopped at Mission ended with 0 of 2 and Begin debrief focused.

No document overflow at sampled live stops. I checked visible states, focus and rendered calendar strips. I did not audit packet contents, every animation frame, audible timing, a live Door 19 opening or the direct no-pocket path. All six root checks passed with 223 tests and a build warning about chunk size.
