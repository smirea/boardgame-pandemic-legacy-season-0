# Following a destination and returning to the table

December 13, 2026 · C08, C03, B05–07 · Camera only · Prologue spoilers

## What the player saw

On `225d4e1d` the camera did move. Fitting the whole board on every frame suppressed most of the approach and pulled the view off course. A drive to Toronto at 1440×932 moved its center from (205.19, 284.50) to (191.20, 299.83) while the target grew just 36.77 → 37.31 CSS pixels. The Player deck shifted down 20.89 px. At 1728×1117 a return drive to Washington and the Paris Threat both moved the deck left and down about 22–24 px. Debug Table in full view and Live One screen agreed at both sizes.

The [fit](../../apps/ui/src/lib/scene/framing.ts) now measures the resting pose on resize. Only the [live camera](../../apps/ui/src/lib/scene/DeskScene.svelte) renders and projects the moving table. [Table.frameCity](../../apps/ui/src/lib/scene/table.svelte.ts) keeps the existing passing Stage sequence. A drive, flight or disclosed Threat takes the eye partway toward the destination with a steady pitch. It approaches for 340 ms, holds for 180 and returns over 440 at normal speed. A larger sideways move crowded the Los Angeles edge arrow against the orders on a flight west. The smaller pan keeps both ends usable. There is no new input, blocking wait or second animation. A following cue takes over the current pose. Undo can reverse a pawn while the glance finishes. Restore and discontinuous seek clear it immediately.

## Repeat the rehearsal

Used `bun run build` and `API_PORT=48573 bun run start`, two disposable [Chrome profiles](../../scripts/interaction-harness.ts) and local signaling. First open Debug → Table & Turns, four people, seed 42, Prologue, Return to table, F8. For Live, import the same [milestone](../../apps/ui/src/lib/debug/table.ts) with a fresh recording through Continue. For the edge case swap Threat deck positions 0 ↔ 22 and 1 ↔ 3 before creating the recording, putting Sydney and San Francisco first. No earned campaign or public room.

Sample the Player deck button’s projected width and center and the map aim ring's bounding rectangle on animation frames. The deck stays at the same sheet coordinates across pawn changes. Its width in CSS pixels shows the apparent scale. These are measurements of real interactions in the built client.

| Live cue | 1440×932 rest → peak → rest | 1728×1117 rest → peak → rest |
| --- | --- | --- |
| Drive to Toronto | 62.40 → 63.84 → 62.40 | 74.88 → 76.60 → 74.88 |
| Commercial flight to Los Angeles | 62.40 → 64.63 → 62.40 | 74.88 → 77.56 → 74.88 |
| Sydney Threat | 62.40 → 64.03 → 62.40 | 74.88 → 76.83 → 74.88 |

- **Debug.** Used Undo during a drive. Resized during Washington → Toronto, where the enlarged target settled to (246.23, 340.78) at 1728. Drew both Player cards, then Paris and Saigon. The camera stayed at rest during the initial lift of each Threat.
- **Two people.** The host took Agent 1 and approved the guest as Agent 2. Sent Washington → Toronto → New York before the first crossing finished. Repeated with the windows exchanged. Both showed the two locations in order with a continuous lean, one return and two actions left. Keyboard inspection of Leningrad on the host worked while the guest drove. The ring returned to the same city after Escape.
- **Edges and interruption.** During the flight to Los Angeles, clicked Sydney at (1149, 646) at 1440. The projected center was (1148.56, 646.70). Sydney offered routes with the action count unchanged. Tabbed to the map from Unrecorded flight, typed `syd` and pressed Enter for the discard preview. Confirmed, then used Undo in flight. Both seats ended in Los Angeles with one action left. In One screen at 1728 completed the same flight and picked the opposite San Francisco label during the lean.
- **Rejoin and replay.** Reloaded the guest during the second Threat. The guest returned to turn two with the deck at rest. In a separate One screen recording, fly to Los Angeles then Sydney, end actions and draw four cards. Step forward from 0, interrupt with Start at 1440 or End at 1728. Saw 0/7 and 7/7, with deck centers back at (764.25, 559.33) and (917.10, 670.57) respectively. Replay has its own shorter board.
- **Reduced motion.** Saw no deck movement while stepping the flights and Threats or watching the other player draw. On resize, the [global 1 ms transition](../../apps/ui/src/routes/layout.css) could leave the keyboard ring at x=544.53 while Leningrad was at 688.83. Measuring after the root font change preserved both center and diameter through repeated resizes in Debug and Live. At 1440 the ring measured (688.83, 169.27), diameter 36.31. At 1728 it measured (826.61, 202.50), diameter 43.58. Enter opened Leningrad with two surveillance.

No document overflow in sampled Live frames or at either settled Debug size. During a reduced-motion shrink the Debug shell kept its old 1117 px height for the first frame at 932 px, then fit. Reported the outer layout separately. All six root checks passed, including 195 tests. Build warned about chunk size. This covers selected routes and an interrupted local connection. The [48-city aiming rehearsal](aim-check.md) is separate. No exhaustive campaign layouts, WAN latency or audio judgment here.

## Integrated resize

On top of `1b594179`, the [layout rule](../../apps/ui/src/routes/layout.css) now eliminates CSS transition time for reduced motion. Giving every element a nonzero transition duration had animated viewport dimensions for one frame. At 1728×1117 → 1440×932, the first three animation-frame document heights in full-view Table are now 932, 932, 932. Previously they were 1117, 932, 932. On growth, the body reached 1117 on the first frame. Under reduced motion the Player deck bounding rectangle stayed at the same position and width throughout the sampled Toronto flight. Undo remained available.

With ordinary motion in One screen, the [Toronto flight](hand-continuity-check.md#undo-while-a-kept-card-is-still-rising) approached the destination after showing the card. The projected Player deck bounding widths ran 69.766 → 72.264 → 69.766 and 83.725 → 86.731 → 83.725 px. Both positions returned to the starting coordinates at the sampled precision of 0.01 px.
