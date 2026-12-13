# Reopening a debug inspection

December 13, 2026 · A05, A08, B02, V04 · base `28e280ee`

I used the built client with `bun run start` on the worktree port, an incognito T3 Preview tab and a disposable Chrome profile. All cases below ran at 1440×932 and 1728×1117. The document stayed within the viewport. Only debug fixtures were used.

## Reproduction

In Pieces & Vehicles, click White Roadster. Press Escape and immediately press Enter on the returned tile. At 1440 the second opening came 19 ms after dismissal. The original `close` fired 6 ms later with the dialog already open. Only Close remained and focus fell to the document body. At 1728, inserting Tab before Enter opened Black Launch and then lost it the same way. In Decks the same sequence left Threat spread empty.

## Retest

Six dialogs now release the outgoing selection on the closing `beforetoggle`. This also retires the old print retry focus, comparison preview and unconfirmed Forecast draft before the next inspection. No input is delayed or discarded. Threat spread mounts the controls before calling `showModal()` so the browser can focus Forecast.

| Control | What remained after immediate reopening |
| --- | --- |
| White Roadster | Escape → Enter kept the title, Driver, canvas and focused Close. F8 → Escape → Tab → Enter showed Black Launch with the same controls. Escape returned to Black Launch. Clicking Close then White Roadster took 7 ms at 1440 and 5 ms at 1728 between clicks. Both traces showed the old close arriving after the new opening. The canvas widths were 672 and 806 pixels. |
| Door 47 | Enlarge, Escape and Enter restored the 219-pixel scan at the initial scale with Enlarge focused. Tab between Escape and Enter selected compound piece 1 and its own scan. |
| Play draw sequence | Interrupting ArrowRight with Escape and Enter returned to 0/59. Escape → Tab → Enter drew Leningrad from the first tile. A single deal animation was in progress at 117 and 167 ms respectively. It settled at 1/59 with the printed text visible. Escape returned to the Leningrad tile. |
| Threat spread | Forecast received focus. Moving Saigon behind Tokyo and reopening without confirming restored Saigon to first of six. Escape returned to Threat spread. |
| Compare | ArrowRight previewed Fedora. Escape and Enter returned to the selected No hat cell and its portrait. ArrowRight worked again in full view. Escape returned to Compare. |
| Story → debrief → Index sheet | Close received focus alongside the 1329-pixel scan. Tab reached the transcript and Escape restored Index sheet. |

I toggled F8 inside each changed inspection and repeated rapid reopening with Chrome emulating reduced motion at both sizes. The same controls remained available. The selected model, print, spread, fitting or sheet stays in its native dialog until dismissal. The deal still runs from the pile to the drawn slot. An interruption discards the previous draw and only the newly requested deal can finish. Six debug handler replacements add zero production bindings or cues.

Cards and the Pieces city marker have no deferred cleanup. I reopened Atlanta in Cards and moved between Atlanta markings in Pieces. Both retained their content and focused controls. Safari, Firefox and failed asset requests were outside this run.

The six root checks passed with `bun run` — `lint:ci`, `lint:design`, `lint:arch`, `typecheck`, `test` (196 passed) and `build`.

## Integrated run

With `e1888352`, the camera corrections and reduced-motion layout change, tried White Roadster → Escape → Enter with no intervening wait. At 1440×932 and 1728×1117, each reopened dialog held one canvas, the title, Driver and a focused Close. With reduced motion, Escape → Tab → Enter retained Black Launch. Selecting Pink and White changed the driver. In Decks the interrupted sequence reopened at 0/59 with Close focused. Neither page scrolled the document.
