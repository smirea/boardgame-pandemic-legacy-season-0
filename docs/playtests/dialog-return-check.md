# Returning to a debug inspection during asset recovery

December 13, 2026 · A05, A08, D07, B02, V04 · built at `a892e441`, including `e1888352`

I found no lost selection or unexpected focus transfer after a late close or asset response. I used `bun run start` with the built client, an incognito T3 Preview tab and a disposable Chrome profile with reduced motion emulated. Both passes covered 1440×932 and 1728×1117. Only debug fixtures were opened. A local proxy forwarded static files and archive scans and blocked other API paths.

## Two ways out of each dialog

On each route focus the named button and press Enter. Send Escape → Enter or Escape → Tab → Enter without a settling delay. Check the focused control, content and next input after the queued close. I recorded native `beforetoggle` and `close` events and waited for frames after the key sequence. The old close sometimes ran before the next opening and sometimes afterwards.

| Route and starting control | Escape → Enter | Escape → Tab → Enter |
| --- | --- | --- |
| Pieces · White Roadster | Close focused, Driver present, canvas width 672 or 806. Tab and Right changed rotation to 1. | Black Launch with Close focused. Right on Rotate reached 2 and Reset tray restored 0. Escape returned to Black Launch. |
| Pieces · Door 47 | After enlarging, the 219-pixel scan reopened with Enlarge off and focused. Enter enlarged it again. | Compound piece 1 had its own 412-pixel scan and entrance text. Enter enlarged it. Escape returned to its tile. |
| Decks · Threat spread | In Preview, focus Saigon and press Right to move it second. Reopening restored it to first of six. Forecast took focus and Tab then Enter switched to Tracking. | Play draw sequence opened at 0/59. Right drew Leningrad from the pile into the drawn slot. |
| Decks · first Play draw sequence | Press Right just before Escape. The new pile stayed at 0/59 with Close focused until Right drew Leningrad. Reset in Preview returned it to 0/59. | The first card tile started a deal that settled on Leningrad at 1/59. In reduced motion another Right reached Havana at 2/59. Escape returned to the Leningrad tile. |
| Wardrobe · Compare | Preview Fedora with Right. Reopening focused Side part · No hat with the portrait present. Right previewed Fedora again. | Focus reached the Alias text area. No comparison stayed open. |
| Story · debrief · Index sheet | Close focused alongside the 1329-pixel scan. Tab reached the transcript. | The next fixture, debrief/100, became selected and the sheet stayed closed. |

## Failed and delayed requests

Return no-store 404s for the URL fragments below. Timings are proxy delays. I repeated each case at both sizes. Document height stayed within the viewport.

- In Preview block both `vehicle-car` and `741da7f6009d8841`. Open Door 47 and press Escape → Enter. Both traces reopened in 12 ms with the original close still pending. Enlarge kept focus alongside the named failure. Three Tabs and Enter retried the print. Another 404 left Retry print focused.
- Delay the next 404 by 850 ms. Press Enter on Retry print and immediately Escape → Tab → Enter. The compound scan and Enlarge survived the late failure. The Pieces scroll position stayed at 2687 or 3227 pixels through dismissal. Revisit the failed door, allow the scan after 650 ms and press Enter on Retry print followed by Escape → Enter. The 219-pixel scan returned with Enlarge focused and usable.
- Retry loading while the car remains blocked. The failure returned focus to Retry loading. Allow the car after 800 ms, retry and open Door 47 during loading. Enlarge retained focus as the models filled in above the print. Escape returned to the door tile. The restored tray supported both vehicle inspections.
- In Story block `4cb30bb6a4e3afcc`. Reopen the failed sheet and activate Retry card. Another failure kept Retry card focused. Allow the scan after 650 ms and retry followed immediately by Escape → Enter. The scan returned with Close focused. Tab reached the transcript and Escape returned to Index sheet.
- In reduced motion delay the door 404 by 750 ms. Retry and immediately press Escape → Enter. The new inspection opened after 4 or 3 ms respectively. The old close fired with the dialog open. The delayed failure left Enlarge focused. Retry again, Escape and activate the debug shell’s Reset before delivery. Focus stayed on Reset, the index returned to the top and the next inspection showed the failure on the correct door.

These are Chromium observations of the controls and visible effects of late callbacks. I did not measure every animation frame, inspect active saves or exercise other browser engines. The six root checks passed with Bun (`lint:ci`, `lint:design`, `lint:arch`, `typecheck`, `test` with 204 passing, and `build`).
