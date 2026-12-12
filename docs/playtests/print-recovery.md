# Printed faces and retry

12 December 2026 · A04, A05, A08, V02 · `85620af` and `7babe81`

I repeated the [collection census failures](census-check.md#missing-material-and-recovery) at `3cd816c`. The blocked map produced a 500 in both indexes. Unblocking Event art and pressing Reset left one canvas missing in Cards and two in Decks. Legacy 00-01 had a broken scan and no visible retry. Searching Story for `debrief/index` found nothing.

I used `bun run build`, `bun run start` on a private port and the repository’s BrowserHarness with a disposable Chrome profile at **1440×932 and 1728×1117**. With caching disabled, I blocked each pattern before opening the route, then removed the block and used **Retry images** in that page or its open dialog. The time origin stayed the same through each recovery. The accessibility tree contained one alert on the blocked Cards page and one inside the open Forecast dialog. The sampled layouts had no document scroll, text overflow or top-layer problems.

## Cards and Decks

The default indexes retained 386 cards and 476 deck positions. Healthy runs had 189 and 267 painted thumbnails respectively. In Cards I marked Atlanta with Here, enlarged it, flipped twice with F and switched to the original scan. In Decks I drew Legacy 00-01, flipped to the briefing and used Right to reach 00-02 at 2/81.

| Block | Interaction and result at both sizes |
| --- | --- |
| `*event-a-holdover-from-the-war.webp*` | Select A Holdover from the War. Retry while still blocked, then unblock and retry again. Cards restored the thumbnail, inspection and enlarged canvases. Decks restored both 250×350 thumbnails and the 750×1050 held face at Player 32/59. |
| `*ff910e2efc70-24.webp*` | Select Legacy 00-01. Enlarge in Cards or draw in Decks. The transcription remained available. Enter in Cards and Tab then Enter in Decks restored all three and two copies respectively at 725 pixels natural width. F showed the mission briefing. Decks stayed at 1/81. |
| `*world-map-base*.jpg*` | Cards kept 45 painted thumbnails and restored 189 with Atlanta’s green Here mark intact. Decks kept 53 and restored 267. In Threat spread I moved Saigon after Tokyo with Right while the map was missing. Retry restored six 750-pixel faces in that order. Confirm order and Draw threat moved deck/discard from 39/9 to 38/10. |

At 1440×932 I also blocked all three together. In enlarged Cards I unblocked only the map and scan. Retry left only the Event warning and 188 painted thumbnails. A second retry after unblocking the Event restored 189. In Decks a single retry restored 51 → 267 while the Event remained drawn at 32/59.

## Debrief index and live controls

In Story & Sound, search `debrief/index` and press Enter, or choose **debrief → Index sheet**. The [separate sheet](../game/records/debrief/index.md) opens above the current reading. I blocked `*4cb30bb6a4e3afccf2e844301c3385f3d80ce4fd.jpg*` and used **Retry card** after unblocking. The 1329×2000 scan returned beside the transcription through section 252 and the unreadable footer. Tab and End reached the footer, Escape returned focus to search. I reopened the sheet from the list, closed it and selected D100. The sheet is separate from the 153 numbered entries and has no live story disposition.

I started one private game through New campaign → Play on one screen → Start Prologue. On the first Legacy draw at both sizes, I blocked the front, chose Show card, unblocked and used Retry card. Both scans loaded, the card turned and Continue reached the next draw. In Table & Turns I used the default four-seat Prologue fixture at both sizes and played A Holdover from the War. The action log recorded the Atlanta safehouse. Ending actions and drawing Cover of Darkness changed the Player deck from 49 to 48. No existing campaign was used.

All six root checks passed with `bun run` — `lint:ci`, `lint:design`, `lint:arch`, `typecheck`, `test` (156 passed) and `build`. These checks cover the two print indexes, the index sheet and the sampled shared components. Renderer, Pieces, Wardrobe and Travel recovery are separate assignments.
