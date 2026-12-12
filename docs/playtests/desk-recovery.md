# Renderer and Pieces recovery

12 December 2026 · A05, A08, C07, V02 · `3cd816c` → `7eaecbe`

I used `bun run build` and `bun run start` at 1440×932 and 1728×1117. In a private T3 preview I served the built app through a local no-store proxy that returned 404 for one matching asset. I also used the repository BrowserHarness with a fresh Chrome profile, caching disabled and URL blocking for network failures. Each fault started on a fresh document. I compared `performance.timeOrigin` before and after recovery to distinguish retry and header Reset from a reload.

## Before the change

At both sizes I reproduced the [census](census-check.md) failures. Blocking `world-map-base*.jpg` or `vehicle-car*.glb` replaced Renderer with 500 Internal Error. A blocked car left Pieces with no model cells. After unblocking at 1440, Reset still failed and switching to Renderer produced 500. Blocking `741da7f6009d8841eeba16f2e92451cd030fb4de.png` left both the Door 47 thumbnail and enlarged inspection image at zero natural width with no alert.

## After the change

| Rehearsal | Observed result |
| --- | --- |
| Block the map or car in Renderer. Choose Travel during the failure. Restore the URL and press Retry loading or header Reset. | The header and scenarios stayed usable. The alert named the file, including when Chrome only reported a failed fetch. Retrying while blocked produced another alert. Retry kept Travel at 0/2. Reset returned to Opening at 0/9. Both paths restored the board in the same document. |
| Block the car in Pieces. Hide all and turn one token over. Restore the car and retry. | The remaining groups showed 30 tokens, 12 markings, 48 cities and 277 prints in 56 groups. I could inspect Atlanta while the model was missing. Retry restored 50 variants with 29 tokens still facedown. Header Reset restored all faces. I opened the Pink Roadster and changed the driver to green. Switching directly from failed Pieces to Renderer after unblocking also restored Opening. |
| Block Door 47, scroll to its tile and inspect it. Retry while blocked, then unblock and retry again. | The tile indicated how to retry. The open dialog named the record and path and kept the archive text. Retry restored both images at natural width 219, cleared both warnings and allowed Enlarge. Closing and using header Reset also worked. At 1440 I requested decoding for all 277 thumbnails and all succeeded. |
| Delay the coffee cup by 3.2 seconds and block the car in Pieces at 1728. Unblock, retry, press Reset and switch to Renderer before the cup arrives. | Opening appeared without a stale error. The proxy saw one request for each of the eight unaffected GLBs, one rejected and one successful car request and one map request. The prepared templates remain shared. The scene still owns its tinted copies. The existing desk bundle and map loaders already discard failures. |

At each size I used reduced motion, Burst and Restart on all 16 replay scenarios. Each reached its last frame, including Opening 9/9 and Disease 5/5. Free play Draw and Undo moved 48 → 47 → 48. No document scroll appeared at either size. The Chrome harness reported no uncaught errors and no overflow or top-layer issues in sampled recovered views.

## Shared consumers and limits

At 1440 in the isolated Campaign station, a blocked car on Play on one screen showed the model error. After unblocking, Return home and starting again reached the two-seat Prologue lobby in the same document. At both sizes in Table & Turns, I returned to the staged Prologue, drove Agent 2 from Washington to Atlanta and undid it. The action count went 4 → 3 → 4 and the pawn returned to Washington.

No earned saves, networked sessions or full campaign runs were involved. Portrait failures still depend on the separate `loadImageAsset` change. Cards and Decks have separate recovery work. I changed no tests. All six root commands passed with `bun run` — `lint:ci`, `lint:design`, `lint:arch`, `typecheck`, `test` (156 passed) and `build`.
