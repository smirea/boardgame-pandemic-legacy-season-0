# The next signer's cabinet

December 12, 2026 · F01, F02, B05–07, A05 · `0052a80d` to `663ae48b` · [Portrait finding 4](portrait-surfaces.md#reproduce-the-findings)

I built and started the app on a private port. I used temporary Chrome profiles with the HTTP cache disabled. The synthetic four-person January Forge save used seed 42, all 48 stamps per booklet and the [four Allied outfits](portrait-surfaces.md#signing-play-and-votes). Wardrobe validation, save parsing and world checks passed. These were staged visits.

## Signing without first visiting June

In Table & Turns I opened Frank’s passport and clicked **Sign alias**. I sampled the canvases on animation frames from the click. On the old build 41 of 77 still had the initial 300×150 dimensions in both first samples. At 1440×932, 29 remained at 198 ms. At 1728×1117, 24 remained at 190 ms. In One screen at the larger size, 24 remained at 225 ms.

On the new build, every row below had **77 of 77 drawings at full opacity in the first sampled frame**. The first frame’s 16×16 pixel copies of each tile matched the settled sheet. I also checked for nontransparent pixels in each settled canvas at 1440×932. No tile was empty. Cold means a fresh page. Warm means restoring the synthetic save in the same page and signing again. These timings include the work of the browser and the sampling tool.

| Built surface | Size | First frame | During the return · elapsed, outgoing editor opacity, incoming mirror left | At rest |
| --- | --- | --- | --- | --- |
| Table & Turns, cold | 1440×932 | 96 ms | 147 ms, 0.215, −19 px | 665 ms |
| Table & Turns, warm | 1440×932 | 17 ms | 52 ms, 0.687, −64 px | 652 ms |
| One screen, cold | 1440×932 | 111 ms | 145 ms, 0.274, −25 px | 662 ms |
| Table & Turns, cold | 1728×1117 | 94 ms | 129 ms, 0.292, −32 px | 662 ms |
| Table & Turns, warm | 1728×1117 | 19 ms | 66 ms, 0.686, −76 px | 667 ms |
| One screen, cold | 1728×1117 | 117 ms | 148 ms, 0.282, −30 px | 665 ms |

The last column gives the final sample, with the editor gone, the mirror at x 0 and focus on Agent 2. With reduced motion the first warm samples at 22 and 15 ms respectively already showed those positions. The starter Character builder at 1440×932 showed 35 tiles for June and issued no observed Jade drops or Bordeaux request. The debug Wardrobe still showed 94 tiles for Frank and 95 for June.

## Interruptions and recovery

- **Slow art.** In a temporary browser profile I held the Jade drops and female Bordeaux image requests across signing. Both tiles showed ink dots while the other 75 stayed at full opacity. At 1728×1117 Bordeaux grew from 45% opacity just after release to 75% at 61 ms and 100% by 178 ms. At 1440×932 with reduced motion it stayed at 100%. No unhandled rejection appeared.
- **Fast switch.** In Wardrobe at both sizes, I switched Frank → June → Frank while holding both requests. I released them after switching back. All 94 sampled drawings matched Frank’s original sheet. Focus stayed on Frank.
- **Failure.** At both sizes I blocked Jade drops before loading the table. Frank had no recovery notice. Signing still worked. June had one marked tile. Enter on **Retry artwork** while blocked retained focus on Retry. Unblocking and pressing Enter again restored the tile and returned focus to Agent 2.
- **Shared room.** The 1440×932 host and 1728×1117 guest joined as the first two people in the same four-seat save. The guest focused Simone on the host’s rack. The host used Left, Right and Enter to switch Frank → Simone → Frank repeatedly. The guest’s focused Simone stayed at x 1012 through the changes. The guest chose Ken then June and both clients showed the same operative. Reloading the guest with the two requests held restored June without a departing panel. The late prints filled at full opacity. Both people signed with Enter and the host saw both checks. Neither document scrolled in these exercises.

## Motion handoff

Input delta **0**. The editor still returns toward `slot/seat/black`. The mirror moves from the left into `mirror/green-allied`. The passport opener stays at `slot/green-allied`. Drawings settle in their existing `data-piece` buttons. Warming uses the same available choices as a fresh cabinet and the same face, slot, value and loose flag as painting. It neither sends a command nor changes seen markers. A new attachment clears a retained tile before waiting and only the current attachment can paint it. A failed drawing uses the existing recovery control. Reduced motion and restored mounts skip the opacity transition.

All six root checks passed with 194 tests. The other portrait findings are separate.

## Switching away from a failed drawing

Neon found a flash on the reused Bordeaux canvas. I reproduced it on `ae4c4dad` at both sizes in Wardrobe. Block the female Bordeaux WebP, choose Frank, then June, then Frank again. The cached 320×320 drawing returned at 45% opacity at 13 ms and took until 184 ms to reach full opacity. Clearing the failure notice had briefly exposed the previous drawing’s waiting state.

Only the attachment that finishes loading now fades in. A failure or a change of attachment clears its motion state before the shared recovery control updates. With the request blocked, the same canvas returned at full opacity on every sample from 9–341 ms at 1440×932 and 12–344 ms at 1728×1117. The entire canvas matched Frank’s original print. Enter on Retry while blocked retained focus. Unblocking and retrying returned focus to June.

I also switched away while the request was still pending. Frank returned at full opacity. Back on June, releasing the request took the tile through 45%, 62%, 84% and full opacity at both sizes. No unhandled rejection appeared. In a fresh One screen run, all 77 tiles were ready and fully opaque at the first samples of 119 and 105 ms respectively. The outgoing editor was still present, Agent 2 had focus and neither document scrolled. All six checks passed again with 194 tests.
