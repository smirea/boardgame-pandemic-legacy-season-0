# A reserve for the score

December 13, 2026 · Partial G04, B08, G09 and V04 · Staged December CIA turn

The old composer waited until the next downbeat was less than 180 ms away to queue a whole bar. A busy page could let the instruments and reverb die out before the next callback. The audio clock kept running.

I used the built app on a private loopback Bun server and a disposable muted Chrome profile. Two temporary AudioWorklet taps counted consecutive frames with both channels exactly zero, after music ducking and at the final trim. They ran on the audio thread during stalls. I also recorded scheduler callback intervals, source starts and ends, and context state. These probes measure digital signal. They cannot establish listening comfort, device behavior or the cause of any earlier uninstrumented dropout.

## Reproduction

In Story & Sound, jump to sound and start December crisis. In live play import a fresh two-seat December CIA milestone, seed 42, through Continue → Import a backup → One screen → Continue. The synthetic save passed engine validation. Select Drive or ferry, then Atlanta. For controlled starvation, block the main thread for 6.05 seconds and then 4.38 seconds, allowing a callback between them. In play put the first block after opening Drive and the second after selecting Atlanta.

On `ac8983df` at 1440×932, the longest simultaneous silence was 2.755 seconds in Story and 2.528 seconds during Drive. The baseline Drive used just the first block. The longest scheduler intervals were 6.089 and 6.063 seconds respectively. The musical performances vary.

An intermediate seven-second reserve covered the original stalls. At 1728×1117, a separate 150× CDP run including control lookup and Drive produced a 16.572-second callback interval and 6.605 seconds of exact silence on both taps. I could not assign that entire interval to gameplay. A separate lookup alone produced a 1.335-second gap. Sending the pointer directly to the measured Drive position produced an 8.817-second interval with an 8.413-second long task.

## Scheduling

Keep enough complete bars for 18 seconds of playback, covering the longest interval above with some margin. Beyond that reserve, restart at the next phrase position without playing missed notes in a burst. The reserve costs extra nodes at startup and on musical changes. Ordinary ticks add a single bar as needed. Snapshot changes that leave period, threat and tension alone keep the arrangement.

A change replaces future sources from the next downbeat more than 40 ms away. Keep the previous bar’s ringing notes. Restore the form and pressure from before the replaced bar so even a quick reversal can continue the original section. Harmony, position, tempo and period follow the audio clock. The mix responds immediately. Muting freezes the clock and stops the scheduler. Leaving cancels future bars and limits the current bar to its fade.

## Built playback

On both laptops the December → Prologue switch scheduled the new bass at the next bar (182 ms and 176 ms after scheduling began, respectively). The last queued sample lay about 18 seconds ahead. During the controlled stalls, the next bar arrived without a single all-zero stereo frame on either tap.

| Viewport | Surface | Longest scheduler interval | Longest exact silence on either tap before mute | Final silent tail sampled after reset or exit |
| --- | --- | ---: | ---: | ---: |
| 1440×932 | Story | 6.087 s | 0 | 2.389 s |
| 1728×1117 | Story | 6.089 s | 0 | 2.352 s |
| 1440×932 | Drive to Atlanta | 6.076 s | 0 | 2.155 s |
| 1728×1117 | Drive to Atlanta | 6.078 s | 0 | 2.133 s |

At both sizes, Mute all suspended the context and left zero composer intervals. Unmute returned one interval and music. I used Reset in Story and Undo → Table menu → Save and leave in play. Each left zero tracked sources and zero scheduler intervals. The final tap measured silence after the session disconnected. The internal music tap keeps the retired bus connected for observation, so its reverb can continue privately. The documents fit with no vertical scroll.

At 1728×1117 I dispatched a pointer press and release on Drive at 150× just after entering play. The longest task took 7.779 seconds and callbacks were 9.807 seconds apart. With Atlanta, Toronto and New York offered, I then held the main thread for 16.572 seconds at ordinary CPU speed. The callback gap reached 16.639 seconds. Both taps recorded zero silent frames across the 32-second sample. The source count was 157 after entry and 184 after refill, including queued notes. Selecting Atlanta and leaving returned it to zero.

All six root checks passed, including 227 tests. The build warned about large chunks. No physical listening, earned campaign, network session or endurance pass was part of this check.

**Motion handoff.** No new controls, moving objects, routes or inventory changes. The existing Atlanta drive and Undo still follow the table’s movement path. The change affects only scheduling and cancellation of the accompaniment.
