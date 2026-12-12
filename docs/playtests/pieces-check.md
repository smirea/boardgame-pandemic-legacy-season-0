# Pieces and symbology · 12 December 2026

A04, A05, A08, C03, C07 and V02 · Local branch `pieces-symbology-coverage` from `0e18bc6`, implementation `4e3c1c1` and `520b9ff`. Controlled rehearsals in the built UI, with an isolated Chrome profile and this checkout’s API port. No campaign imported.

## Inventory

- The tray has 50 variants. Four pawns, three vehicles in each of four finishes, all six pairs, four trios and one four-seat stand, and 23 miniature entries. The three numbered agent stacks draw on 36 agents. Both safehouse finishes share eight pieces. Each of three affiliations has three vans. There are 24 trackers, three objective tokens and one threat marker. The archive supplies only the star face for the objective stack.
- The [census](../game/census.json) records seven starting Incident tokens and seven more in Box 0001. Both scans are present. Rule Y and the engine share seven Incident/Outbreak tokens during play. The three cube grants are 6, 10 and 12. Also checked 12 each of Pursuit, Checkpoint and Action, five satellites and both security pools (nine keypad and 21 region or affiliation).
- There are 564 face-bearing records in scope. They include 454 tiles, 53 PEARL pieces, entrance 47, 35 loose stickers, three sheets, six overlays, three folios, three team textures and six token prints. Identical art and equivalent text within one source share a thumbnail with quantity and record IDs. Scrolling loaded all 277 thumbnails in 56 groups from 274 distinct files. These are archive records, including simulator extras. The game supply is separate.
- Loose tiles include 96 surveillance, five permanent safehouses and ten counter-surveillance. Doors 24 and 30 supply six and twelve more counter-surveillance stickers for different uses. Door 46 has six unnumbered exposures. Door 38 has four ones, four twos and three threes. Door 44 has six centers and six bugs. Also checked 12 contamination, five tunnels and three chronic infections. Eight source transcriptions include unreadable areas. The scans remain available alongside their text. The three untranscribed regional liabilities use pack text.

## Reproduction

Ran at 1440×932 and 1728×1117. Each route kept the document at the viewport size. Long indexes scrolled internally.

1. In Pieces, inspect Pink Roadster, change Driver to green and rotate. The paint and portrait changed together. Highlight the four-seat stand and press Escape. Focus returned to the original button. Matched, Hide all, one reveal and Reset tray left all 30 visible again, without the highlight or rotation. Hidden results disappeared from captions and accessible names. F8 filled the viewport and restored the controls.
2. Jump to City markers. All 48 city canvases and 12 single markings were present. In Bugged, combine contamination, counter-surveillance, target and exposure 3. Removing the center cleared its bug. Clear markings reset the preview. Washington retained its printed safehouse. In Printed pieces, open the Allied sheet, enlarge, scroll the scan and read the separate transcription. Box 0008’s Satellite exposed all five source IDs. A cold load of `/debug/pieces#cities` landed below the toolbar. Blocking the car GLB produced an alert while prints and tokens remained available. Unblocking it and using Retry loading restored the 50 variants.
3. In Symbology, Tab to a medallion, pin with Enter, dismiss with Escape, enlarge the glyphs and jump to the rules. Reset restored index size. Counted 29 symbols, 46 traced icons and 27 field manual stickers through BB. Action and Action Token have different badges. Pursuit matches Rule X.
4. In Infiltration, use PEARL Reveal and select both Entrance–Gatehouse tokens. Their results were keypad 5 then Neutral. Three visible tokens became five. Table & Turns → Reveal tokens gave the same result across a resize between picks. In the four-person Prologue, seed 42, Drive or ferry from Washington to Atlanta moved Agent 2 and reduced four action glyphs to three. Undo restored Washington and four at both sizes.

Only local GETs for app assets and scans appeared in the inspected tab. No external requests, WebSockets, campaign saves or IndexedDB databases appeared. Table initialized local preferences and an empty checkpoint list. All six mandated Bun checks passed, including 130 tests. No tests changed.

## Integration limits

This base skips the unnumbered exposure in the board painter, draws a vehicle mount over part of the portrait and uses the ordinary action glyph in Reserve. The lead reports fixes in `3a37865`. Recheck those three surfaces after integration. The rehearsals do not establish campaign reachability, remote synchronization or all map hit targets.
