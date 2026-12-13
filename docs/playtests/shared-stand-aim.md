# Aiming past a shared stand

C03, C07, B02, V04 · December 13, 2026

On the built `2ba9c1c2` table, expand Washington and move to New York. Drive or ferry stayed open on click. Paris also intercepted London. In One screen, A Holdover from the War → Choose on map proposed a Los Angeles safehouse when I clicked San Francisco above the Los Angeles fan.

I used disposable Chrome contexts on a private localhost build. All backups came from `tableFixture("prologue-play", count, 42, false)` with everyone in the named origin and zero engine violations. I ran Table & Turns first, then Continue → Import a backup → One screen. Both sizes fit without document scroll.

- **1440×932, four seats.** From Washington (288,320), pause between heads, cross to Mercer (311,286) and Hayes (359,282). The fan stayed upright and the name followed the face. Mercer opened Agent 3. The white roof (344,323) opened Washington. New York (293,270) took the drive in Table. The Event proposed New York in both entries. From Los Angeles (50,349) the Event proposed San Francisco (64,289) in both. Bennett remained reachable at (65,309). In One screen I canceled, drove to San Francisco and undid the move. Typing San on the map and pressing Enter opened the route choices. Escape returned to San Francisco.
- **1728×1117, three seats.** From Paris (648,374), crossing London (614,293) and East Berlin (703,305) gave both marked readouts. I drove to East Berlin in Table and London in One screen. Undo returned to Paris. Clicking London's exposed agents (560,280) offered the London drive and its Incident warning.
- **1728×1117, two seats.** In both entries I drove from Washington (345,386) to New York (352,324), leaving the pointer over New York. The group separated. Activating Undo without moving the pointer returned both operatives to a compact stand. Each drive took one action and Undo restored four.

The invisible plane only holds the fan open. A neighboring disk takes precedence over an overlapping shared portrait inside the printed rim. Outside it, the visible cutout remains actionable. The same portraits straighten and spread from the base, then settle back after leaving. Picking another city or changing group membership cancels the pending leave and clears the hover even without a pointer exit. Travel and Undo retain the existing vehicle path. Removed one `T.Mesh` click binding (7 → 6, table and scene 115 → 114, overall 458 → 457). No new motion path.

All six root checks passed, including 237 tests. These were staged local turns. I did not exercise network play or every possible overlap.

## After review of `8a4c06a8`

Reproduced the expanded four-seat Washington stand after driving to Toronto and undoing without moving the pointer. From Agent 1's non-active seat, the unmarked San Francisco disk opened Bennett's profile.

On the corrected build at 1440, Table took the Toronto click (190,280). In One screen I left the pointer on New York and activated Toronto in the order list instead. Both left three compact portraits, then four after Undo. The New York safehouse preview closed with Escape to a compact stand. Mercer still opened Agent 3 after pausing between heads. The non-active seat opened San Francisco's city details.

At 1728 the three-seat Paris drive to East Berlin and two-seat Washington drive to New York both returned to compact stands on Undo. Renderer → Opening reported New York with no marked routes. In One screen, crossing the three-seat Rome stand to (703,305) opened unmarked East Berlin with four actions intact. No additional binding changes. All six checks passed again.
