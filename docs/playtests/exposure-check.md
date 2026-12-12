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

## Integrated sequence

The engine applies a trial once. The conductor exposes only the previous board and the stickers already pressed. The group can inspect the table while handling the next city, return to the same card and tear all unused blanks together. A filed card and its map mark share a single cue. During June, deciding whether to return a Symptom precedes opening the rules and receiving the new stock. A failure at game end uses the same procedure before the mission report.

- Replayed February’s recorded turn 7 from step 75 in the built Table workbench. For the network check I copied the position to three isolated local browser identities. Nina disrupted two sites, Martin opened pocket 46 and Clare applied the rule from F. The three browsers restored at the Johannesburg press. Simultaneous clicks converged on one write-in, an unnumbered sticker and two unused blanks. Reloading all three at the tear, arming it, pressing Escape and confirming by keyboard spent one action in total. The Game End index showed one Johannesburg card. The blind playthrough itself ran on the earlier build.
- At 1440×932 and 1728×1117 I exercised the same production controls with early unnumbered stock, London at 1, Bombay at 2 and Havana at 3. In the failed February case the group placed three stickers, read the other failed objective and saw three retained cards in the report. April produced one unused card. All four June cities saved produced a single stack of four. With two September trials already prevented, a failed third site produced one card and two blanks. The three cards used for a completely prevented September trial are left unused per Debrief 230. That entry gives no instruction to tear them.
- An offline rehearsal covered 33 combinations across the five trial months with the real rules and projection, including both answers to the June return and zero through three prevented sites. It reloaded 329 handling positions, compared saved and replayed stopping points on the first physical step and destruction, and replayed the accepted commands. Those numbers include intervening pocket and box handling.
- An unversioned save produced with the presentation code from `f29966e` at Debrief 149 still opened at that reading. A former early tally that interrupted the trial now resumes at the next unread instruction so that the tally cannot reveal the outcome early. New backups and interrupted recordings use the same versioned position.
