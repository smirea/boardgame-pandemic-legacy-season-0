# Returning an operative to the row

B05, B07, C04, V04 · March spoilers · December 13, 2026

Built from `e6d2d2fd` with the PlayerHand change. Used `bun run start` on loopback, Chrome at 1× with normal motion, 1440×932 and 1728×1117. In Table & Turns select four people, seed 42, Fill milestone hands and March — Box 0001 MEDUSA. Export a copy. Import through Continue in separate browser contexts for One screen and Host online. The host took Agent 1 and approved the guest for Agent 4. Two seats stayed away.

## Following the upper right corner

Before the fix, moving from Agent 3 to the map in debug took the dossier from 282 px to display none at 179 ms. The node stayed mounted until 363 ms. Svelte makes the departing element inert. Watching that element for a cover dismissed the preview at the start of the retreat.

The inspection now watches the persistent seat button. The existing scale transition keeps the small portrait hidden until the dossier returns to its corner. There are no new controls, input bindings, cues or timings. Removed one DOM reference binding. Deliberate dismissal still clears the preview immediately.

- In debug, One screen and the guest seat, sampled the bounding rectangle and portrait visibility on animation frames. At 1440 the guest expansion went from 118 through 195 to 282 px. After the 160 ms grace the return passed 240, 178, 142 and 119 px before removal. At 1728 the corresponding widths were 142 through 234 to 338, then 288, 214, 171 and 142. Only the resting portrait showed after removal. Document height stayed at the viewport height.
- Returning after 55 ms held full width. Returning around 215 ms reversed the guest retreat through 157 → 198 → 229 → 282 or 189 → 237 → 274 → 338. Moving instead to Agent 2 left only that dossier open. Escape during its retreat restored the row. In One screen at 1440 the dock returned from 304 to 189 px. With reduced motion Agent 3 swapped directly back to rest.
- At both sizes in One screen and as guest, moving over Hanoi spread all seven cards with affiliation and region. Moving onto the map closed the fan. Drive or ferry cleared the preview and Escape returned to the order. Shift+Tab back through the row opened Agent 3 and Escape kept focus there. At 1440 Tab to Mexico City spread seven cards and Shift+Tab restored the preview.
- Clicking the dossier opened Dr. Mercer’s passport. Escape initially reopened the preview when focus returned because the button still held focus for a tick after the table became inert. Kept the restoration guard through that handoff. Repeated click and Enter followed by Escape on both clients at both sizes. Inspect Agent 3 held focus with the row at rest.

All six repository checks passed, including 263 tests. This rehearsal covered local inspection in a staged turn. It did not advance the campaign or assess audio.

## When Ping keeps focus

Neon flagged a missed return at `eb8be255`. In Table & Turns open Agent 3’s passport, Tab to Ping, then press Escape. Ping kept focus as intended, but the first Shift+Tab visit back to Inspect Agent 3 showed no dossier. The guard now expires after the table becomes interactive and the focus restoration tick runs, even if the portrait never received focus.

Repeated in debug, then One screen and as the guest in a fresh local room. At both laptop sizes Ping kept focus after Escape and the first keyboard visit opened the 282 or 338 px dossier. Enter and Escape returned quietly to the same button. Tab reached Mexico City with Neutral and North America, Shift+Tab reopened the dossier and Escape dismissed it in place. Rechecked the guest retreat through 119 and 142 px respectively and reran all six checks. No change to inputs or motion.
