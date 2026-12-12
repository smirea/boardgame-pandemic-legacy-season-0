# Infiltration rehearsal · December 12, 2026

Full spoilers. H01–04, B03, E12, M06–12, V03. Base `a241ab2`, branch `infiltration-room-grants`. Four seats, seed 42, isolated built UI. No earned saves. The engine checks below started in staged worlds and used `step`, projected options and `violations`. They do not establish campaign continuity.

| Evidence | Reproduce | Observed |
| --- | --- | --- |
| Static | Infiltration → Open, Crowded, Spent | All four sheets remain in the index. 28 rooms, 26 security connections and five hatchways. Spent marks completed missions and the filed Door 41 overlay. |
| Staged | Visit a room → Visit, Exhausted or Burn | Visit applies entry effects. Exhausted removes opportunities, with no room decision in all eight choice rooms. Burn puts the next scratch on a burn mark. Approach puts the operative on the near side with a matching hand, without resolving the destination. |
| Commands | Approach each connection from each side. Use the first matching order, unlock first where needed. | 62 moves and 10 separate unlocks accepted. Door 1 comes from Dossier 47. The other 13 doors opened by movement, including paired 8, 10 and 11. Both token pools exercised. |
| Commands | Visit each choice room. Take the first grant, then restage and decline where offered. | Seven declines accepted. Archives requires a card. See the physical choices below. On burn, Courtyard, Director’s Office and Briefing Room all forfeited the grant. |
| Commands | Visit Office, Records Room without 41 and Manufacturing Facility. Visit Security and Holding Cells and resolve liability. | One Action token each in the first three. One scratch at Security and three at Holding Cells. |
| Commands | Objective → complete the printed discard | Safehouse, HQ and Langley led to D104, D123 and D226. PEARL September, October, both Novembers and both Decembers led to D182, D180, D102 and D107 respectively. HQ requested the report, October a checkpoint, November token distribution and December Door 41. |
| Commands + save | Place 41 before crossing from Loading Dock to Records. Round-trip through `toSave` and `parseSave` between crossings. Repeat with Gatehouse → Monitoring Room. | Records revealed Khartoum once and stayed filed on re-entry. The tunnel survived before Door 7 opened. Crossing opened it and restored the two-token decision. Unknown symbols remained null. |
| Refused | Wrong alias, Observe, Empty hand, No computer | Entry required a Soviet alias. Observer had no move. Neither an empty hand nor Osaka alone matched #5 + Neutral. |
| Physical · workbench · 1440×932 | Rule R, Computer, Approach → Entrance to Gatehouse, Mop up, Reset site | Santiago alone worked, as did Osaka with the device. Paris + São Paulo stayed in hand after the two-card reveal. Mop-up scratched one and returned to Novosibirsk. |
| Physical · workbench · 1440×932 | Approach → Gatehouse hatchway, Undo. Hatchway → unlock, cross, reveal two, Revisit | Toronto + Washington showed keypad 10 and Door 7. Undo restored seven cards and the closed hatch. In the open-room rehearsal Tokyo + Toronto paid, Paris was revealed, the tunnel survived a fresh seed-43 deal. Revisit copies doors, tunnels and overlay into a fresh milestone. |
| Physical · workbench · 1440×932 | Door 6, Loading Dock, Langley Briefing Room | Courtyard gave two tokens after one scratch. Taking Mexico City showed D105, Door 43 and a Chronic Infection. One Quiet Night arrived only after discarding São Paulo and finishing the second scratch. |
| Physical · workbench · 1728×1117 | Control Room, Archives, December objective | Discarded Paris to destroy Europe’s Satellite, recovered Washington into an eight-card hand, discarded five at Laboratory and saw D107 then 41. |
| Physical · Table & Turns · 1440×932 | PEARL entry → Blueprint, exit, undo, Door 6, decline. Two routes, Reveal tokens, Swap tokens, Armory | Exit returned to map. Undo restored the entrance. Discovery disabled Undo. Escape returned focus to the tunnel. San Francisco opened Door 10. Turned two backs and swapped #5 and Neutral by keyboard. Returned from map to Access Panel. Chose a Johannesburg Visa. |
| Physical · Table & Turns · 1728×1117 | Director’s Office → room → London + Washington, then Two routes | Confirmed one passport scratch before the nine-card hand, discarded Tokyo and San Francisco to seven. Tokyo opened both rooms under Door 10. No document scroll at either size. |

**Lead handoff.** At the base revision the shared unlock log names Monitoring Room while Door 7 is sealed. Reproduce with p-h1 from Gatehouse and only doors 1 and 2 open. The workbench uses the projected offer for that receipt. The engine owner was asked to use visible room titles in the shared history. Timed site retirement across actual months, a network interruption and full campaign debrief pacing remain integration checks.

## Neon follow-up on `e8f23a3`

- Reproduced the lost Director’s Office selection and Escape after focus moved to the desk. After correction, at both laptop sizes, Return to map → Choose reopened the blueprint with the room pressed and the order sheet on the left. At 1440×932 the direct room control did the same. London + Washington still led through the scratch to nine cards. All 553 offers across the seven sheet-driven rooms identified their source. Access Panel still uses the tokens.
- Visit a room → Shortfall now stages one Action token, one City discard or a failed trial with three cards still attached. The engine offered no grant in each case. Read the corresponding stock labels in the built workbench at 1440×932 (Courtyard and Director’s Office) and 1728×1117 (Loading Dock).
- At 1440×932, Observe stayed on seat 1 watching seat 3 without Door 41 or mop-up controls. Escape after a desk click closed the order and focused Door 6. Open → Place Door 41 → Revisit twice retained the sticker and changed the Entrance–Gatehouse pair from Soviet + Allied on seed 43 to Europe + Allied on 44.
- In the integrated Two routes scene the door offers each legal approach. A click on a specific corridor or hatchway selects that passage directly. With Door 10 still sealed, the workbench offered two Asia cards through the corridor and seven City cards through the tunnel. The same Novosibirsk card entered the Director’s Office or the Medical Ward according to the chosen route. In Table & Turns the door and individual passage controls reached those same two rooms. Door 8 separately accepted Peking at keypad 2, revealed the Records Room and Archives together, then credited the Records Room’s one Action token. Undo was disabled after all three discoveries. Both laptop sizes stayed within the viewport. The tunnel log uses the door number before the reveal, including older saves.

Neon XHigh approved integration at `b6f7e51` after checking 156 staged states and both laptop sizes. The review also noted a debug footer shortcut that lost the selection. After routing it through the room handler, Visit → Control Room → Control Room → showed the pressed room and a left-hand sheet at both sizes. Discarding Paris destroyed the Europe Satellite.

## Integrated paired doors

On `1c9a1ef` a sealed Door 10 spanned x918–1084 at 1440 and its route sheet occupied x916–1168. The sheet covered the door and the button reported it was unselected. Door 8 also lost its selection. The workbench held a second copy of the selected room, which hid the problem there.

Now each surface derives the highlighted area from the current offers. In Two routes at 1440 and 1728, Door 10 stayed pressed and the sheet opened on the left. The same test in Table & Turns placed the sheet at x20–272 and x24–326. The sheet stayed put through payment. Door 8 kept its sheet on the right. Both doors were identified only by number until entry. I used Novosibirsk on both approaches to 10 and Peking on both approaches to 8.

| Door | Through corridor | Through tunnel |
| --- | --- | --- |
| 10 from Laboratory | Director's Office at 1728 | Medical Ward at 1440 |
| 8 from Monitoring Room | Records Room at 1728, gained one Action token | Archives at 1440, no cards to recover |

Each arrival opened the shared sheet before exposing both names and showed Agent 3 in the chosen room on Continue. All four runs had zero document overflow.

## June keypad feedback

In Table and isolated Continue, imported copies of the June entrance and front room after commands 62 and 93. Reproduced the premature mismatch at the entrance, where the hand contained 5, 9 and 4. With the fix, inspecting the revealed token identified the missing 6. Both other symbols remained face down. In the front room the hand covered 9, and inspection of 9 + 1 correctly identified the missing 1. The return route still listed San Francisco or Shanghai. Reversed laptop sizes across surfaces.

On a compatible copy, exchanged Osaka with Buenos Aires in the deck. At both sizes selected the basement through the 9 + 1 token, reviewed São Paulo and Buenos Aires and spent one action. The basement opened and both cards remained in hand. No document overflow. Card legality and symbol matching are unchanged.
