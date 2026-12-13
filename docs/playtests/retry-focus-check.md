# Keyboard focus after asset retries

12 December 2026 · A05, A08, D07, V04 · based on `035b13e`

I ran the built app with `bun run start` in one incognito T3 tab at **1440×932** and **1728×1117**. A local no-store proxy returned 404 for one asset at a time. I pressed Enter on Retry while the asset was blocked, checked the focused element, then restored the asset and pressed Enter again without moving focus. Each repeated failure left Retry focused. No document scroll appeared.

| Surface and blocked URL fragment | Result after recovery at both sizes |
| --- | --- |
| Pieces · `vehicle-car` | Focus stayed on the Models section. Tab reached Black Operative and Enter opened its inspection. |
| Renderer · `world-map-base` | Focus stayed on Scenario. Two Tabs and Enter advanced Opening from 0/9 to 1/9. |
| Pieces · `741da7f6009d8841` | Open Door 47 and Tab three times from Enlarge to Retry print. Both scans returned at 219 pixels wide. Enter on Enlarge switched it on and Escape restored the tile. |
| Story · `4cb30bb6a4e3afcc` | The debrief index opened on Close. Shift+Tab reached Retry card. The 1329-pixel scan returned with Close focused. Tab reached the transcript and Escape restored Index sheet. |
| One-screen Prologue · `ff910e2efc70-24` | In a new local game I drew the first Legacy card and chose Show card. Shift+Tab reached Retry card. Both faces returned at 725 pixels wide. Enter on Flip drawn card turned it. I switched to Read print and back to repeat at the larger size, then continued to the next draw. |

At 1440, tabbing to the transcript during a delayed manual retry kept it focused. Closing the dialog before completion left focus on Index sheet. Dispatching an online event at 1440 and letting the timer retry at 1728 both restored the scan without moving focus from the transcript.

At 1728, a delayed failure left focus on Restart in Renderer and Close in Door 47 after I tabbed away. Closing Door 47 before failure left focus on its tile. A late car failure left the open Door 47 dialog on Enlarge. Retrying the blocked `coop-cutout` portrait in the Story cast list focused the recovered portrait.

All six root checks passed with `bun run` — `lint:ci`, `lint:design`, `lint:arch`, `typecheck`, `test` (180 passed) and `build`.
