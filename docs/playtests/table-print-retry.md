# Card artwork recovery at the table

13 December 2026 · D07, A08, B02, B05–07 · base `300aecce`

On the built Table & Turns page, blocking `event-a-holdover-from-the-war.webp` and the Threat back `aa482b9d84bb83f3f3e4fd9d3fdd13fb6f68103e.jpg` left an empty hand face and a broken image. Chrome reported both “Failed to load image asset” and “Missing print”. Neither failure offered recovery.

I used the repository BrowserHarness, a disposable Chrome profile with cache disabled and `bun run start` on port 26387 after `bun run build`. I staged four-seat seed 42 copies in Table & Turns and imported synthetic backups through Continue. I opened their own recordings through Replays. Document width and height matched the viewport in the sampled failed and restored states.

## Prologue

At 1440×932 with ordinary motion and 1728×1117 with reduced motion, block both files before opening the table. Retry images appeared once below the teammate hands. The reverse retained the identifier `back/threat` and the name “Threat card · face down · Image unavailable”. Neither the alert nor the reverse named a city.

- Open A Holdover from the War. Retry while blocked. The hand and inspection stayed in place. Restoring only the scan removed the archive warning and displayed the 725-pixel image. Retry kept focus. Restore the Event and press Enter again. Both canvases returned at 750 pixels wide and focus moved to the open inspection. I checked partial recovery in the smaller debug view.
- In live play I used Drive or ferry and Enter while both files were unavailable. The log recorded Agent 2 moving to Atlanta. Shift+Tab and Tab returned to Retry images via Draw. With no inspection open, successful recovery focused Table menu. In the larger view I retried inside the Event inspection and closed it with Escape.
- Play reached Atlanta with the warning visible. In the smaller view I restored both requests with 850 ms latency, pressed Enter on Retry images and immediately selected Start. The new frame had no stale warning and kept focus on Start through both arrivals. In the larger view I used Home, retried while blocked, restored both files and pressed Enter. Focus returned to Position in the game. Right sought to frame 1.

## July

I gave the active player Mild Paralysis from supply and moved the South America Satellite and first Escalation to the top of the Player deck, recounting each pile. I blocked only the three card WebPs. At 1728×1117 with reduced motion I confirmed End actions, drew twice and inspected Escalation in Table & Turns and live play. The debug retry restored the Symptom and inspection at 750 pixels, the Satellite and two smaller Escalations at 250 pixels. In live play I closed the failed inspection before retrying. The four remaining copies recovered and the next order stayed Advance threat marker.

At 1728×1117 with ordinary motion, Replay End showed four failed copies. Start retained just the Symptom, which recovered on retry. At 1440×932 with reduced motion I blocked only Satellite and Escalation. Start cleared the alert without retry. End brought it back and Retry images restored the current frame. No new uncaught exception appeared during these recovery runs.

## Handoff

Retry images uses the existing print notice click binding. The declarative binding count is unchanged. Only the bitmap inside each existing slot changes. No new motion, cue, command or shared state. A departing face releases its callback and a jump mounts a new campaign with its own failure list. The checks covered local play and recordings. They did not cover network peers or bare archive images outside PlayingCard.

All six root commands passed with `bun run` — `lint:ci`, `lint:design`, `lint:arch`, `typecheck`, `test` (207 passed) and `build`.
