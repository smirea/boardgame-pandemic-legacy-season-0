# Leaving a table during a stinger · December 12, 2026

Partial G04, D07 and B08. December spoilers. Used the built poster at `/` with a disposable Chrome profile, the worktree API and Vite preview. Chrome's speaker output stayed muted. Measured Web Audio connections, scheduled starts, gain values, audio time and the post-limiter analyser. This covers the signal reaching the browser output. Human listening and long-session fatigue remain open.

## Reproduce

Start with `december-cia`, two seats, seed 42, original deck. Move all but the first Player card to discard from the back with `removePlayerDeckCard`. End actions and draw as p1. Record the accepted `CONTINUE` from the exhausted deck and save its presentation at index 6, the draw before 12-06. Both worlds passed `violations`. The earlier campaign is synthetic.

Use Continue → Import a backup → Continue. Draw the card, open Table menu, choose Mute all and Save and leave. Wait 5.4 seconds on the poster. Choose New campaign → Play on one screen and unmute from the Prologue menu. Also try Save and leave without muting within half a second of the draw.

On `4a18889` at 1440×932, the audio clock stopped at 10.768 seconds through the muted wait. After unmuting, 20 scheduled stinger sources still had future starts routed to output. Music duck gain was 0.496. The fast exit left 16 future starts and gain 0.499 in training.

## With session teardown

Ran the following at 1440×932 with normal motion and 1728×1117 with reduced motion. Neither viewport had document overflow.

| Path | Observed result at both sizes |
| --- | --- |
| Muted wait | Draw scheduled 25 stinger sources. With 20 starts pending, leaving disconnected every old source from output even while the clock stood still. The Prologue stayed muted until unmute. Duck gain stayed at 1 and training produced a signal. |
| Fast exit and repeated starts | The poster was silent and the new score produced a signal before and after the old composer's delayed disconnect. The music fader settled at 0.495 with the default 55% score setting. Repeated transitions shared one context and one recording bank request per page. |
| Hidden exit | Brought another tab forward, confirmed the game was hidden and suspended, then invoked the actual Save and leave button by DOM click in the background. No old source remained routed. Returning to the poster gave zero output and starting training restored music. |
| Replay | End → Step back → Step forward replayed the draw. Switched from 1× through 2× to 4×. Music fell to about 0.163 and duck gain to 0.502. Close replay disconnected the phrase. Training reached 0.495 and 1 respectively. |
| Late recordings and restore | Held the Riviera MP3 request through the draw and exit. Released it in training. The new score started, with no stinger or 0.5 gain target. Continue reopened the drawn 12-06 with Replay line available, no new stinger and duck gain 1. |

Also muted and unmuted during the same draw at 1440×932 without leaving. The phrase resumed, duck gain reached 0.500 and then recovered to 0.995. Session teardown leaves ordinary pause and resume intact.

All six root checks passed with `bun run` for `lint:ci`, `lint:design`, `lint:arch`, `typecheck`, `test` (182 passed) and `build`.
