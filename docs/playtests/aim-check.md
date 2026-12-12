# Map aiming · December 12, 2026

Built rehearsal of `0ee33d7` from `0e18bc6` for A04–05, B02–03, C01–03, C06–07 and C10. Ran `bun run build` and `bun run start` on the worktree port with isolated browser profiles. Both 1440×932 and 1728×1117 fit without document scroll. All six checks passed, including 130 logic tests.

## Renderer

- Open `/debug/renderer` → Opening. Tab from Full view into the map. Up from Washington reached New York. Typing `sao`, `bog` and `tok` found São Paulo, Bogotá and Tokyo. Arrows and letters alone left the output unchanged. Enter and Space selected the city. Escape returned to Full view.
- Clicked all 48 medallion centers at the smaller size and all 48 printed name centers at the larger size using the real camera projection. The output matched each city. Read city, affiliation and region on hover or focus. Corrected missing hover on the Washington stand and surveillance tokens, then checked Washington, Havana and Paris again. All four Washington portraits picked separate seats. In East Berlin with reduced motion the two portraits picked seats 1 and 2 and the keyboard picked the city.
- Kept focus through F8 and resize. Tokyo's focus center was within 0.1 CSS pixel of its projected center at 1728×1117. In Free play the left arrow aimed at Atlanta without cycling the green pawn. Enter moved it, Z undid it. Space also moved it to San Francisco and Z restored Washington.
- Checked the projected arrow graph from every city at each size. All 48 were reachable from each start. All 2,304 start and unaccented name pairs resolved. The printed geometry matched the 89 connections, with 86 continuous routes and six edge stubs for San Francisco–Tokyo, San Francisco–Saigon and Los Angeles–Sydney. All line points were in bounds. This check covered geometry, not every possible piece placement over a route.

## Table & Turns

In `/debug/table`, use four people and seed 42. Use F8 for the full table. The review pass below also covers the default debug view.

- Prologue, Agent 2. Canceled Atlanta with four actions left. Typed `tor`, pressed Space, chose Drive or ferry over Coordinate and confirmed Spend 1 action. Toronto appeared in the log with three actions remaining. Undo returned to Washington and four actions at both sizes. From Agent 1, Atlanta opened inspection without spending an action.
- A Holdover from the War → Choose on map → Shift+Tab from Back to card. Focus landed on Atlanta, a marked destination. Typing `was` reached Washington, which showed Unavailable. Neither keyboard nor pointer selected it. Escape returned to the city list. Tokyo by keyboard and Sydney by pointer each returned a safehouse preview with Play Event still pending. Arrow keys in the open dialog left the selection alone.
- Fill milestone hands → December CIA and Sabik finales. Four hands showed 7/7. Delhi reported three surveillance markers. Toronto offered Drive or ferry and Place checkpoint. The drive warned of two symptoms and cost one action. Canceled without paying. During Scratch cover → Inspect board, Toronto and Delhi opened inspection only. Returning to the passport made the board inert.

## Review follow-up · `3607d3c`

Neon reproduced three defects on `1b460b9`. Rebuilt and repeated the affected interactions after correcting them. All six checks passed again.

- With and without F8 at both sizes, the readout cleared Table Talk and the Event prompt. In the default view it ended 8 and 9 CSS pixels above the hand area respectively. At 1440×860 full view it still cleared the hand.
- In Renderer, select Tokyo, hover Washington until the stand opens, then click either wing. Both picked Washington at the smaller size. Repeated on the left wing after resizing. The first and fourth portraits still picked separate seats. On the Table the left wing opened Washington inspection.
- Aim at Tokyo, then point at Cairo. The pointer took over and the readout identified Cairo. A stray G during typeahead kept focus on the map. After aiming at Atlanta and clicking Cancel, Right no longer moved the cursor and D opened Draw. Z remains available for Free play Undo.

The lead owns focus transfer into the returning Event and inspection dialogs, disabling the table beneath the debug staging menu and the Event prompt cue. Reported those integration points separately. This rehearsal used local perspectives, not a connected second client or a screen reader.
