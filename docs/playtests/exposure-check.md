# Trial exposure · 2026-12-12 · 9345cd1

Component rehearsal for A04–08, B05–08, G05–08, M02, M04, M06, M08 and M09. Ran the built UI with `bun run start` at `/debug/box` in a private worktree. The fixture uses a fresh lobby projection, so the task supplies the city and intensity before either appears in a campaign. The index listed 48 cities, four intensities, four stack sizes and the existing 51 compartments and pockets.

| Interaction | Observed result |
| --- | --- |
| 1440×932 · Johannesburg, intensity 0 | A drag off the map returned the sticker with zero completions. Dragging it onto the fragment placed one unnumbered mark above the medallion and wrote Johannesburg on the original blank. Replay restored an empty field. A click also worked. |
| 1440×932 · numbered stock | Enter on 1, Space on 2 and restoring filed on 3 showed matching marks and cards. Johannesburg, Leopoldville and San Francisco fit their fields. Expanded the original transcription and infection rules in the index. |
| 1728×1117 · reduced and quarter speed | Dragged the Johannesburg sticker, used the keyboard for Buenos Aires and clicked Novosibirsk. Reduced motion settled immediately. At quarter speed a double click on Sydney moved a single sticker across the desk, then the city appeared on the card. One completion. Restoring filed showed the result without a completion. |
| Both sizes · one through four blanks | Each count formed one stack with no city. Pulled two unnumbered cards down together. A short or upward drag left the cards intact. Enter armed the tear, Escape canceled it and two fresh presses destroyed the stack. Restored destroyed with zero completions. Also rechecked Box 0005 by keyboard. |
| Control changes | Read only disabled the press and tear. Dropped confirmations held at zero for both tasks. Reset gesture allowed a fresh submission. Extra Enter presses left the count at one. The document had zero horizontal and vertical overflow at both sizes. |

The original landscape Infection faces keep the write-in field and omit the later Outbreak instructions on the in-play treatment. The city, badge and moving mark come from the board painters. The card stays blank until the sticker lands. During rehearsal the card image intercepted a pointer drag. Excluding that image from pointer input allowed the drag to reach the map.

All six repository checks passed, including 131 logic tests. This rehearsal covers standalone and externally supplied steps. Live scheduling, the 1050 ms hold, board inspection during that hold, peer synchronization, saving and campaign replay remain integration checks.

## Neon review and recheck

Neon reproduced two defects on `819dfec`. After a dropped submission, switching to read only left a loose sticker on the map and locked out the next press. In the rebuilt UI, changing control restored the loose sticker to the card with zero completions. Returning control and dragging to Johannesburg completed once. A dropped click and subsequent double click on San Francisco also completed once.

The fourth blank extended beyond the tear mask. After narrowing the stack, the top edge cleared the mask by 4.9 px at 1440×932 and 5.9 px at 1728×1117. Checked the intact stack, drag tear and restored halves. All six checks passed again.
