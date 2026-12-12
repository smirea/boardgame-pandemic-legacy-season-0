# Portrait and travel artwork recovery

12 December 2026 · A05, A08, D07, F01, F05–06, V02 · `portrait-travel-retry`

At `cba60c6` I repeated the [census](census-check.md#missing-material-and-recovery) failures. Blocking `face-marcel` left Jack’s mirror and 41 of 94 swatches empty without warning. After unblocking, Reset recovered the mirror but left 41 empty swatches. Blocking the book stalled Arrival. Blocking Simone and Mop top stalled Region. Blocking Monte Carlo stalled Passport. Each sat at “1 remaining” with no recovery control. The standalone builder also mounted zero canvases on a cold load with Jack missing.

I ran `bun run build` and `bun run start` in the worktree. A private T3 preview used a local no-store proxy returning 503. For the laptop and motion checks I used BrowserHarness with a private Chrome profile, disabled caching and blocked matching WebP requests before navigation. Checked 1440×932 and 1728×1117 with normal and reduced motion. Retry kept the document’s time origin. Sampled layouts had no document scroll or text overflow.

## Wardrobe and Character Builder

- Block `face-marcel` in Wardrobe. The 42 affected canvases showed crosses and one alert. Tab and Enter on **Retry artwork** while blocked kept focus there. Fit Crew cut and Fedora, open Compare, Shift+Tab to Retry, unblock and press Enter. All 317 canvases painted, including 200 hat combinations, with focus back on Crew cut · Fedora. Escape kept the fitting. Unblocking and using header Reset separately restored all 95 canvases.
- At 1440, block both `face-marcel` and `hair-crew`. Fitting Crew cut and Fedora left 43 crosses. Restore the face and retry, then restore the hair and press Enter again. The count fell to three and then zero. Keyboard focus on Fedora opened its in-bounds description. The harness flagged it as occluded because the slip passes pointer hits to the canvas underneath. Escape dismissed it.
- At 1728, compare Outfits while wearing Fedora and Pencil. Retry restored all 204 combinations. Switching to Helen returned both pieces and selected French twist. Neither piece nor Mop top appeared on her shelves. Jade drops did.
- Cold-load `/character-builder` with `face-marcel` blocked. The builder mounted 37 canvases with 14 marked. Fit Fedora, open Passport and enter “Dana Mason”. Retry while blocked, restore the face and press Enter. Focus returned to Alias with that exact draft. Wardrobe showed Jack wearing Fedora.

## Travel

In Travel Rewards, use two seats, Simone, Paris. In both motion modes at each size, retry once while blocked, restore the request and press Enter on **Retry travel art**. The failed presentation stayed pending until recovery. Continue cleared each reward and returned focus to its launcher.

| Block | Action and observation |
| --- | --- |
| `book` | Play Arrival. One quiet stamp finished without opening a reward. Reset during failure also allowed another arrival. |
| `face-simone` or `hair-mop` separately | Play Region. Europe showed Ivory holder, Rose window and Mop top. The incompatible cut stayed on felt. Unblocking before Play Region also repainted the previously failed Mop top index tile without a separate retry. |
| `female-dinner` | Play Passport. Monte Carlo appeared with five prints. Already shared showed the outfit and Ivory holder without a New claim. Repeat gave no new entry. |

With **Arrive together**, I separately blocked Simone, Ivory holder (`mouth-holder`) and Monte Carlo. **Skip animation** advanced only the failed visit. The next traveler showed Chamonix or the Europe case with Chandeliers, Rose window and Mop top. The counter went from two to one to empty. Pause travel hid the recovery controls without advancing. Inspect board, pause, resume and Return to reward kept the same case. The index still flagged independently missing art until restored.

In Table & Turns, January turn one, four people, seed 42, I blocked the book and drove Agent 3 to Atlanta. At 1440 with reduced motion, Field files hid the warning and Escape restored it. At 1728 with normal motion, Undo removed the warning and restored four actions. Driving again and retrying after unblocking showed Dr. Mercer’s Allied Atlanta stamp. At both sizes the log showed one drive and three actions left after retry.

## After Neon review of `d58627b`

I reproduced a lost alert after dialog removal, focus falling to the body on travel retry and Tab jumping from chat to Return to reward. I repeated these checks after the fixes at 1440×932 reduced and 1728×1117 normal.

- In Wardrobe I simulated losing draft ownership by removing the open Occupation dialog, and toggled a visibility class on the photo’s parent. Retry followed the visible portrait and returned to Alias with “Dana Jane” intact. With Jack and Pencil blocked, restoring both and retrying inside Compare cleared 244 of 245 markers and returned to the selected cell. The unrelated Pencil swatch waited until Escape and a separate retry.
- I hosted an isolated January fixture through Continue and Host online, with two seats, seed 42 and green Allied missing only Atlanta in North America. With the book blocked, I drove to Atlanta, opened Room chat and typed “Hold this draft”. The warning stepped aside while typing. I tabbed to Send, retried while blocked, restored the book and pressed Enter. Focus returned to Send. One Atlanta stamp and one Cascades reveal followed. During Inspect board, Tab from the draft reached Send. Return to reward and Continue restored Send and the exact draft. In a separate run Space on Skip animation returned to Send, kept the draft and cleared the warning without a reveal.
- At the same table I blocked `female-flight`, inspected Drew and fitted Aviator. Retry after restoration cleared all three markers and focused Remove Aviator. The jacket stayed selected through Passport and back. Fitting it triggered an unhandled preload rejection in the lead-owned [seat helper](../../apps/ui/src/lib/game/seatHelpers.ts#L83), reported for integration.
- At 1728 I focused a temporary feedback input in the regional reward dialog past its closing time. The reward stayed open and Continue returned to Play Region. This simulated focus only.

All six root checks passed with `bun run` — `lint:ci`, `lint:design`, `lint:arch`, `typecheck`, `test` (158 passed) and `build`. No tests changed. I did not exercise a live peer, chat paging, earned saves or a full campaign. Cold table startup still requires its starting faces and read-only surfaces remain inert. The [travel sweep](travel-check.md) covers award rules separately.

## Integrated roster and travel retry

At `8e168e2` I reproduced the unhandled preload error on a hosted January fixture by fitting Aviator on Dr. Bennett with `female-flight` blocked. The roster now reports the known image error through the same handler as the other speculative loads. Awaited loads still reject.

Rebuilt and repeated at 1440×932 and 1728×1117. Both runs showed three missing portraits, then zero after retry, with no unhandled rejection. Drove into Atlanta with the book artwork blocked. Retry restored the North America reward for Cascades and Continue returned to play. Blocking Marcel in Wardrobe marked 42 portraits per size. Retrying cleared all 42 without reloading. Both surfaces had zero document overflow. The six root checks passed with 160 tests. These checks used separate local profiles and a staged game.
