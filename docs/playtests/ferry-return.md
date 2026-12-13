# Turning the launch back

December 13, 2026 · B05–07, C03, C07–08, V04

I used the [Los Angeles rehearsal](traveler-aim.md) with a disposable Chrome profile, a private worktree server and built assets. I exposed the live table in the browser response to read its pawn channels on animation frames. Input went through the game controls. No campaign or recording from play was used.

On `01007873`, after confirming Sydney and requesting Undo at 110 ms, I saw the launch at desk x = −0.419 m when the log returned to Los Angeles. It reached +0.462 m before sailing home. The ferry channel also dipped from 1 to 0.66 just after Undo.

The same pawn now turns from its current pose and heading. The table keeps the stage times of each bend for each traveler. It reverses the bends already passed and keeps those still ahead in case Sydney is chosen again during the return. A first version lost that remaining route. I reproduced the shortcut by confirming Sydney again about 100 ms after Undo, then checked that the retry followed the bends across the map and another Undo brought the launch home. The launch stays at full size through a mid-cruise turn. The usual landing spring gives way to the standee. Restore clears the crossing with the stage. This uses the existing pawn-move and Undo inventory entries and adds no control.

## Frame samples

I projected the pawn's x and z onto the original route between the two stand slots. Distances below are metres along that route, rounded. Input delays start at confirmation. Browser focus, command dispatch and frame scheduling add time before the turn.

| Requested Undo delay | First return sample | Furthest sample on return |
| --- | --- | --- |
| 5 ms | 0.022 | 0.025 |
| 110 ms | 0.098 | 0.098 |
| 460 ms | 0.308 | 0.320 |
| 950 ms | 0.632 | 0.635 |
| 1550 ms | 1.035 | 1.035 |
| 2200 ms, after arrival | 1.162 | 1.162 |

I measured these single reversals in Table & Turns at 1440 on the final build. The stage carries a little speed through the turn. The largest sampled distance off the route was 0.0057 m including the landing spring. Each run ended at (−0.4473, −0.0647) with all vehicle channels at zero.

## Built interactions

- In Table & Turns first and then One screen, I typed syd on the map, pressed Enter through Drive or ferry and the payment, then focused Undo and pressed Enter. I typed syd again and clicked the projected center during return and after landing. Sydney opened with Drive or ferry focused. I repeated with reduced motion. Both 1440×932 and 1728×1117 had matching document and viewport heights. On the moving camera the aimed center shifted to roughly (1131, 641) and (1358, 769). After hover and a click at (73, 325) the returned portrait opened Agent 2 in Los Angeles. A frame during the 460 ms reversal showed one launch in the Caribbean.
- In Table & Turns I drove to Mexico City, paid Los Angeles for an unrecorded flight to Tokyo and undid both. The car and plane channels each reached 1 on their respective journeys. In a seed 42 Cargo Pilot copy with the pilot and Allied 1 moved to Los Angeles, I carried Allied 1 toward Sydney and undid during travel. The pilot returned, four actions were restored and Allied 1 was available again in the Sydney passenger list.
- I saved and left One screen and opened the resulting four-step recording. At 1728, rapid Step forward twice turned the launch at 0.177 m and reached 2/4 in Los Angeles. At 1440, letting the moves finish showed Sydney at 3/4 and Los Angeles at 4/4. Step back restored Sydney and Start restored Los Angeles at 0/4 with the vehicle channel zero.
- All six root checks passed, including 223 tests. I did not exercise a network peer, every city pair or every possible passenger combination.

## A fresh departure after settlement

Review of `709bb927` identified a short window after returning a van. The stage can settle a pawn before the table clock reaches the expected landing. I reproduced the stale route on the built table by advancing a crossing 400 ms, reversing for 350 ms and then either settling the stage directly, sending a quiet unchanged view before settlement, or moving another seat into Los Angeles and allowing 275 ms for the shuffle. These were controlled calls to the live scene in a disposable browser.

On the next Sydney departure, 45 ms in, x was −0.378 m after settlement and −0.415 m after the shuffle. The launch skipped its Pacific exit. The table now drops the route on quiet synchronization or a shuffle and checks for motion against the previous stand before reusing it. All three cases reached the first bend at (−0.459, −0.046). I separately used the normal controls to carry Allied 1, undo and open Sydney again. All six checks passed again with 223 tests.

On the combined build after `b9549b2f` I repeated Los Angeles to Sydney at both sizes in Table & Turns and One screen. I clicked the projected city, used Enter on Drive or ferry and Spend, requested Undo after 110 ms and targeted Sydney again. The city offered Drive or ferry again. The second crossing settled at three actions with no document overflow. These were input and destination checks. The path samples above are from the isolated implementation.
