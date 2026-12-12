# City stickers · December 12, 2026

Component rehearsal for G05–07, M04–09, B05, D07 and V04 on the branch based at `ac23668`. Used `bun run build` and `bun run start`, then opened `/debug/box` in a private preview. All cases use isolated milestone projections. Both 1440×932 and 1728×1117 had zero document overflow in either direction.

| Case | Observed |
| --- | --- |
| Santiago · Center → Bug | The unnumbered Exposed mark stayed in place. At 1440 I dragged the center onto the city. Next · Bug started a fresh press with CC already beside Exposed. Dropping on the medallion missed, restored focus and left zero completions. Dropping on the highlighted CC changed it to BUG once. At 1728 Tab and Enter placed the center, then Enter recovered the missed Bug drop under reduced motion. |
| Warsaw · Center only | Dropping the confirmation left the count at zero. Reset gesture returned focus to the loose sticker. Two Enter presses produced one center. Restoring filed showed CC with zero completions. At 1728 an off-map drag returned the loose mark and a second drag completed at 8×. |
| Warsaw · Bug existing center | Read only disabled the gesture. A restored filed step showed the bugged center without submitting. At 1728 I dropped the confirmation on a drag, changed to Read only, regained control and dragged the Bug to the center once. |
| Lima · Crowded center → Bug | The trial, contamination rim, permanent safehouse and intensity 3 stayed visible through both presses. Reduced motion settled immediately at 1440. At 1728 a double click at quarter speed gave one center. A separate drag placed the Bug in its slot. |
| Johannesburg · Exposure | At quarter speed I dragged unnumbered stock at 1440 and clicked intensity 3 at 1728. In each case the single Infection card stayed blank in flight and took the city name on landing. The center and Bug cases showed no Infection card. |

The first Warsaw fixture pulled an elimination cross from an unrelated April objective. The clean Warsaw case now uses the May projection. All six repository checks passed, including 149 logic tests.

## Integration boundary

Each mark takes its own `press` and `filed` steps. The Bug needs the center disclosed in `view.game.cities[city]` before its press. The board painter uses a single slot for CC and BUG. The component never writes game state. Live ordering, disclosure, cues, return labels, saved cursors, synchronized replay and actual campaign play remain with the lead.

## Neon review and recheck

Neon XHigh found one issue on `b1b7a82`. Grabbing the edge of a sticker left the pointer offset from its center. I reproduced both errors on Warsaw at 1440×932. A Bug centered 15 px from CC missed with a right-edge grip, while one centered 92 px away landed with a left-edge grip.

The shared release now checks the sticker’s center. Repeated those drags on the rebuilt page at 1440×932 and with proportionally larger offsets at 1728×1117. The overlapping Bug landed once. The detached Bug returned to its backing with zero completions and keyboard focus. Enter then completed the press. Rechecked Santiago and Johannesburg drags at both sizes, zero document overflow and all six checks including 149 tests.
