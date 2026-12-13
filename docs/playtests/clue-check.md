# July print and missed readings

December 12 · G01, G03, F07, M07 · `3649927` from `d74d15c`. Staged history only. Read [AGENTS.md](../../AGENTS.md) fully on entry, handoff and immediately after every compaction. Repeat that instruction in every assignment and handoff.

## Faces

I compared the supplied front and back scans with the records and the built Story workbench. Before the change, Read print stopped at the form on [80](../game/records/operations/i10.md) and switched from the numbered back to the front. [78](../game/records/operations/i12.md) omitted the sketch. [79](../game/records/operations/i11.md) transcribed the freight bill but ran straight from the empty boat number to the next field.

- The front text now describes the marks and their relative positions on 78 and 80. The bill identifies the blank and the receipt stamp. The same copy appears in Intelligence. Turning an Operations card over and selecting Read print keeps the numbered back. On 80 the floor plan disappeared from the accessibility tree until I returned to the front.
- Both scans of the [divider](../game/records/legacy/end-of-part-1.md) read “WARNING! END OF PART 1”. I could already open that text in Story on the base revision. The scan’s text was inside the artwork loader and the accessible name of the print control gave no warning. The text now loads independently. The transcript uses the printed warning as its heading.

## Returning to a missed line

I used the built app in two fresh Chrome profiles on a private local relay. The host at 1440×932 and guest at 1728×1117 took separate seats after importing a staged July backup from `july-satellites` with three seats and seed 42. I used the engine’s debrief readings to put 78 and 79 in Intelligence and staged 112 → 198 → draw → 80 → 186 together to check the boundaries. This compresses separate events into one rehearsal.

- Both debriefs appeared. The guest continued during the host’s replay of 112. The host continued while 198 was playing. Both reached the draw. A seated player can move everyone on before another finishes listening. This reproduces a way to miss a line. It cannot establish what happened at the original table.
- The guest drew 80. Read print stayed local. In Table & Turns the card entered Intelligence only after Continue. During 186 the guest used **Inspect board → Readings → Older** to revisit 80, 198 and 112, then returned to the shared briefing. Both clients could also open **Readings** from the table and step back from 186. **Field files → Intelligence → Operations Card 80 → Read text** included 198 with the card. The printed 113 is a field on the scan. It did not replace 198. Use Readings for 112.
- At both sizes I also imported a separate history slice through Home, drew 06-14 and the divider, turned the warning, continued to 211 and stepped back through the divider to 06-14. No document scroll. The staged imports establish presentation and recovery only. I checked Chrome’s accessibility tree and playback controls, without a screen reader or a listening audit.

## Neon XHigh follow-up

The review of `149146e` identified two missing illustrations, one divider variant and a gap in how the playtest CLI reads labels. I reproduced all three in Story. The CLI skipped the accessible description, so the button now includes the exposed divider text in its name. Both Chrome and `./scripts/ui-playtest-cli.ts` reported “Read print · WARNING! END OF PART 1” before opening the transcript.

I imported a separate synthetic sequence from `august-soviet` through Home, grouping all three dividers for comparison and staging 191 → 77 → 151 → 82 → 186. At 1440×932 I drew and turned the cards. At 1728×1117 I stepped back through them in Readings. The [ordinary end](../game/records/legacy/end-of-legacy-deck.md) included the printed warning. The [sealed end](../game/records/legacy/sealed-end-of-legacy-deck.md) showed only “END OF LEGACY DECK”. [77](../game/records/operations/i13.md) described the weather map and [82](../game/records/operations/i08.md) the torn blueprint. Both backs showed only the Operations number. I reopened both fronts in Intelligence at both sizes. No document scroll.

All six root checks passed again, including 173 tests.

## Illustrated fronts in Cards and Decks

On `cfca6d5` the July floor plan ended at the filing instruction in both indexes. With the shared print description, inspected Operations 77, 78, 79, 80 and 82 in both Cards and Decks at 1440×932 and 1728×1117. The weather map, arrow sketch, stamped form, floor plan and burned blueprint were described on the fronts. Flipped all five with F. Their numbered backs contained none of those clues. The scans and archive text are unchanged.

Also reopened Debrief 113 in Files and selected Read text. Opened Operations 80 in Story and chose Read print. Both showed the same floor plan description at both sizes. No document overflow. This verifies the rendered text, without an audible screen reader.
