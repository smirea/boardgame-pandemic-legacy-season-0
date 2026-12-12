# Reading affiliation in four hands · 2026-12-12

Campaign spoilers. Built `2624fe0` from `ac23668` for C02–04, C10, B03 and parts of F04 and V04. Used `bun run build` and `bun run start` in an isolated worktree. The fixtures below use four people in full view at 1440×932 and 1728×1117. The document matched both viewports without outer scroll.

## The card and the map

In the original CIA rehearsal, after inspecting Calcutta and pressing Escape, moving onto Novosibirsk left the fan covering the operatives. The hovered card grew, shifted its neighbors and extended to about y=269 at the smaller size.

Kept the overlapping miniatures at rest. The spread now has fixed slots. Studying a card by pointer or keyboard brings out its title in place. The City footer uses the shared medallion and the affiliation from that city. The patterned spine stays visible. Larger cards in the viewer’s hand have room for the region on a second line. Full inspection still names both. Removed the teammate cards’ individual growth and the closing transition that kept moving targets on the board.

| Four-seat December, seed 42 | 1440×932 | 1728×1117 |
| --- | --- | --- |
| Seven cards in one expanded stack | 486×92 | 583×111 |
| Bottom of the spread | y=172 | y=207 |
| Rightmost edge / start of objective column | x=1146 / 1184 | x=1375 / 1421 |

The expanded row still crosses the top edge of the map. Moving down onto the Novosibirsk pair dismissed it immediately and showed Soviet, Asia, surveillance, the permanent safehouse and intensity 2. Tab and Shift+Tab traversed the actual card buttons. Enter opened inspection. Escape returned to the same card. Tabbing out closed the row even with the pointer parked, and another stack could take over without reopening the previous one.

## Repeat in Table & Turns

- **Prologue, seed 42.** With two cards per seat, inspected Agent 3’s Johannesburg and read Allied · Africa. Returned to the card, moved back to Jakarta and advanced to the next portrait. At each size selected Toronto on the map, chose Drive or ferry, spent one action and saw Agent 2 in Toronto and in the log. Undo restored Washington.
- **Prologue, seed 17, Fill milestone hands.** In one deal, hovered Agent 1’s Hanoi (Soviet), Agent 3’s Saigon (Allied) and Agent 4’s Algiers and Johannesburg (both Allied). Switched to Agent 4 and checked the enlarged cards against the African region. Following Agent 2 again, ended actions and drew Cover of Darkness and Escalation. Saw 8/7, then inspected the eight-card spread from Agent 4’s seat at both sizes.
- **December CIA crowded, seed 42.** Opened all three long-name stacks. Tried Warsaw, Lima and Hanoi. From Maximilian’s seat, opened Alexandra’s Mild Paralysis, returned to it and inspected Los Angeles. Canceled the San Francisco passenger preview. Drove to Atlanta alone at 1440 and with Allied 1 at 1728. Undo restored Los Angeles and seven cards.
- **December Sabik crowded, seed 42.** Inspected all three hands and the Hanoi and Counter-Intelligence details. Canceled a two-card selection. At both sizes selected Atlanta and Istanbul by pointer, then Rome, New York and London by keyboard in hand. The counted stamps appeared on the five cards. The order named the discards. One action assembled the team in Los Angeles, leaving Mild Paralysis and Los Angeles at 2/7. Undo restored 7/7.

## Connected guest

Imported a fresh copy of the same staged Sabik position in the isolated Campaign debug page. Hosted locally, claimed Alexandra and approved a second client as Christopher. While unseated, the guest could inspect Valentina’s stack. Once seated, Christopher kept his own seven cards while Alexandra’s orders, action count and log stayed visible. Inspected Los Angeles at 1728 and Hanoi at 1440. At 1440 the host asked for A Holdover from the War. The printed request appeared on that Event and cleared when Christopher inspected it. He closed it without playing. Both clients saw Alexandra move to Atlanta, then return by Undo. The guest saw her assembly in the log and her hand shrink to two while his remained at seven. Both clients left the room.

## Neon review and corrections · `1f8ac66`

Neon XHigh reviewed through `ad13883` and repeated the Table rehearsals at both sizes. It found a gap on diagonal approaches, a stale stack when a hand emptied and keyboard focus left on the collapsed card. The first pointer checks jumped directly to card centers and missed the gap. I reproduced it and rechecked the following changes in the built Table.

- Traced both paths with intermediate pointer positions. In CIA at 1440, moved from (1112, 44) through (1063, 73) to Lima at (973, 126). In Sabik at 1728, moved from (1335, 53) through (1235, 92) to Calcutta at (1083, 151). Also crossed the trigger boundary with successive positions at the same height, reached Counter-Intelligence on the far left and moved diagonally to the rightmost cards in the other two stacks. Clicking the portrait en route still opened the passport. Escape returned to the portrait with the fan closed.
- In both sizes, Escape from inspection returned to the card. Moving to Novosibirsk then released focus. Pressing Enter or Space could no longer activate a buried miniature. In a separate Chrome session with reduced motion enabled, all seven cards reported no spread animation. Both sizes still allowed diagonal travel and immediate dismissal.
- Viewed CIA as Maximilian at both sizes. In an isolated Table copy, used the debug API to stage Alexandra with only Los Angeles and moved her other cards to the discard. Kept the pointer over the expanded Los Angeles card and sent the engine’s unrecorded flight to Atlanta, End actions and both draws through the debug API. Saw 1/7 → 0/7 → 1/7. The satellite launched and Havana stayed stacked until fresh pointer input.

## Boundaries

Undo still left focus on the document body. The guest’s available orders still had arrows and explained the host’s options without letting the guest act. Both belong to the table and order controls. Neon also flagged the separate Renderer debug page, which pins small hands at the bottom and clips their downward expansion. Cover marks, identity and public counts were visible. This check did not exercise a burn, a handover during a scratch, external feedback delivery or assistive technology.

Passed `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (149 passed) and `bun run build`.
