# First turn and exit in Replays

December 12, 2026 · `ed76b15` → `c44358c` · D06 B04 D07 V04 · Full spoilers

I used the built client and scan server on a private loopback address in an incognito tab. I started in Campaign debug and checked opening draws in Renderer. Then I used Continue → Import a backup → One screen → Continue → Save and leave on the poster. I reopened each recording through Replays at 1440×932 and 1728×1117. The document fit both viewports.

## Rehearsal

I used three disposable seats and the engine's recording functions. Training used seed 4 and `advanceThroughMonth`. Before p2's first End actions, p3 played Forecast and reversed the six cards. I attached four earlier recordings to that backup with `pendingReplays`.

- November used seed 42. From the November lobby, start, accept as p2 and reveal the first PEARL token as p1.
- For December, run Continue from the `december-sabik` milestone with `endFixture` set to `some`. Cap a separate copy at step 1, reading index 9, version 8.
- For a mid-game start, take ten training transitions from Turn 2 actions. Encode the initial world and patches as version 1 saves with explicit phases and pending decisions in place of the stack.

On the original build Next turn jumped from 0 to 35 and Previous turn went back to 0. The Table menu at 27 closed playback.

## Observed after the change

| Exercise | Result at both sizes |
| --- | --- |
| Training, page arrows and focused transport | Down twice and Up reached 25, 35 and 25. Previous turn reached 0. Next turn returned to 25. At 24 the bar said Setup and had no marker. At 25 it said Turn 1 at surveillance. Turn 2 and the first Incident appeared at 35 and disappeared on rewind. |
| Moving between frames | Slider Right from 12 to 13 left the board still. Step forward to 14 ran a draw. Next turn interrupted it and landed at rest on 25. Jumping from 24 to 25 and End from 83 to 84 both restored quietly. Renderer Next showed Moscow moving and Seek back cleared the busy board. |
| Forecast and November | Inspect board at 27/84 and 12/39 kept the date as plain text. Escape returned to the same position. The only exit was Close replay. In November, activating the answer marker landed at 38 with its hint. Left removed the marker and hint and moved focus to the slider at 37. Tab and Enter closed playback. |
| Older recording | Opened at Turn 2 actions, frame 0. Next turn reached Turn 3 at 4. Previous turn returned to Turn 2 at 0. |
| Interrupted and finished December | Next turn and End stopped at 10/10 on the interrupted copy. The complete one reached the annual review at 18/18 with 23 calendar entries. Two presses of Escape from November attempt 2 inspected the board and returned focus to the same radio. Right selected December at 18/18. |
| Live controls in isolated Campaign | The lobby, briefing and in-play date still opened the real menu. Back to table and Save and leave worked. |

At 1728 I also closed from inside board inspection, paused playback on the opening reading and tried importing a copy with reading index 999. The poster refused the invalid recording and training reopened. Across the production runs, IndexedDB showed zero write transactions after import. SHA-256 hashes of all four stores matched for the campaign, five recordings and their summaries. The URL and history length stayed unchanged.

The shared transport routes End, Step forward and slider input through the same callback. Replay identifies the forward button by its existing `data-testid` on click capture. The shared control must keep that identifier until it exposes the input kind directly. Keyboard Right outside native inputs still steps. Play and forward steps use the existing motion path. Jumps discard the pending sequence and restore the destination.

All six root checks passed, including 185 tests. Temporary logic checks covered all nine training starts, direct entry to actions and a cap before the November answer. This covers synthetic history and local menu behavior. It does not establish remote recovery, speaker output or every intermediate animation.

## Replay lobby after review

Neon XHigh found the replay title shared the player nameplate style. At both sizes I reproduced a transparent title nearly the width of the header and a two-line Field files label. After giving the static title the header styling, I replayed seed 4 training without the extra Forecast commands in Campaign debug and from the poster. At 0/83 and 83/83, Replay Archive and Field files each fit on one line with cream text on the dark desk background. The title measured 141px at 1440 and 169px at 1728. Close replay returned to the poster. The live lobby title still opened the menu at both sizes. All six root checks passed again with 185 tests.
