# Looking in Reserve during a transfer

December 13, 2026 · B05–07 B09 D06 E10–11 H06 · Campaign spoilers

On `b4abf058` I pressed Continue on the last December warning in Table & Turns and opened Field files → Reserve. Searching for Algiers gave one Infection while Cairo was still traveling to Threat discard. In a separate August Replay, Step forward on Intensify erased “page” and reset the Field manual from match 2 to the initial index as Agent 2 passed to Agent 3.

Reserve now uses the Infection list carried by the board’s visible stock. The opening packet leaves on lift. The returning packet appears on landing, including when it arrives before the city packet. Restore takes the projected list immediately. The list comes directly from each batch’s view. No deck reconstruction, additional animator or new control. Ordinary folders stay mounted when passing between seated viewers. Decision forms still follow the person, pending form and ability to answer. Switching between seated and observer access resets an ordinary folder.

## Rehearsal

Built the UI and ran `bun run start` on the worktree port. Used private Chrome contexts, three synthetic seats and seed 42. Follow [Watching the piles](pile-observer-check.md) for December, including both orders and the last reading at 18/19. For August follow `advanceThroughMonth` from `august-soviet` and save before the ninth opening flip and before the first Intensify. For Intensify keep the natural 34/24 split and set `skipThreat` for One Quiet Night. The next seat starts surveillance. All four initial and resulting worlds passed `violations`. Import one-command recordings as pending replays on a synthetic lobby, save and leave, then use Replays.

On the warning, use Escape to inspect and search Reserve for Algiers before the host advances or the replay steps forward. In full-view Table and One screen, Continue first and open the folder immediately. For opening, use Reveal threat with one left. Sample the moving card ID, search result, input identity, focus and document overflow on animation frames. Times below are milliseconds since sampling started just before input. Both 1440×932 and 1728×1117 had zero document overflow. I saw at most one flight per sampled forward frame.

| Run | First flight | Second flight | End | Algiers in Reserve |
| --- | ---: | ---: | ---: | --- |
| Table 1440 ordinary | Cairo 62 | Algiers 1044 | 2176 | From 2176 |
| Table 1728 reduced | Algiers 43 | Manila 345 | 716 | From 345 |
| One screen 1440 ordinary | Cairo 60 | Algiers 1017 | 2147 | From 2147 |
| One screen 1728 reduced | Algiers 50 | Manila 319 | 686 | From 319 |
| Replay 1728 ordinary | Algiers 69 | Manila 1057 | 2134 | From 1057 |
| Replay 1440 reduced | Cairo 52 | Algiers 304 | 666 | From 666 |
| Guest 1440 ordinary | Cairo 62 | Algiers 1041 | 2177 | From 2177 |
| Observer 1728 reduced | Cairo 65 | Algiers 303 | 737 | From 737 |
| Guest 1728 reduced | Algiers 55 | Manila 355 | 711 | From 355 |
| Observer 1440 ordinary | Algiers 55 | Manila 1038 | 2146 | From 1038 |

Also swapped guest and observer sizes for both orders. The focused query stayed in place. Each return changed from no matches to exactly one. On a 1728 ordinary guest I reloaded during Algiers after Cairo landed. The room restored −690 with no flight, one Algiers in Reserve and an empty Game end area.

During the ninth Threat, Novosibirsk, Algiers stayed available until the Infection packet led by East Berlin lifted. The search changed to no matches at 1290 ms in 1440 Table. At 1728 ordinary and 1440 reduced respectively this happened at 1211 and 293 ms in One screen, 1320 and 326 ms in Replay, 1203 ms on the guest and 294 ms on the observer. The printed Algiers page left with the match.

In both Replays I used Step back during each direction of the Infection flight. The outgoing folder closed. Reopening showed Algiers exactly once in the original location, with no remaining flight. December showed both Game End cards in their starting order and no Algiers in Reserve. Opening restored the Reserve match. This checks the restored state, not every pixel of the outgoing inert replay tree described in the earlier rehearsal.

## Passing a loaded folder

Search Field manual for “page” and press Enter for match 2 of 150, Cover, 2 / 152. In Replay press Play and focus the search again before the automatic step. At 1728 ordinary the same focused input and page survived Lagos lifting at 1548 ms, Escalation at 1794 and settlement at 2144. At 1440 reduced the same search, node, page and focus remained at turn 4. Clicking Step forward directly moved focus to the transport and retained the query and page. A 1728 ordinary guest and 1440 reduced observer kept the focused match while the host intensified. In One screen I entered the search after pressing Intensify. At 1728 it held from the Lagos flight through landing. At 1440 reduced the move had already settled before the folder opened. A modal folder blocks the local action underneath, so the pre-opened handoff was exercised through Replay and peers.

All six root checks passed, including 223 tests. These were local synthetic sessions. No earned campaign or remote latency was involved.

## Integrated folder checks

After `90ba35e9` the lead stepped the December CIA recording from 18 to 19 with Field files → Reserve open and Lagos in the search field. In 1440×932 the Cairo Threat appeared at 164 ms and the Lagos Infection at 1,124 ms. The first match appeared at 2,230 ms in the first sampled frame with neither card moving. At 1728×1117 under reduced motion those times were 188, 401 and 781 ms. The same input remained mounted, with no match throughout either flight.

In the August One Quiet Night recording at both sizes I pressed Enter on “page” in Field manual and advanced through Intensify. Match 2 of 150 and the original input element persisted through the return packet, the Escalation and the handoff. Neither viewport scrolled. These were built Replay checks on private copies.
