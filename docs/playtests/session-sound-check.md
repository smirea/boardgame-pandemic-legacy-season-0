# Leaving a table during a stinger · December 12, 2026

Partial G04, D07 and B08. December spoilers. Used the built poster at `/` with a disposable Chrome profile, the worktree API and Vite preview. Chrome's speaker output stayed muted. Measured Web Audio connections, scheduled starts, gain values, audio time and the post-limiter analyser. This covers the signal reaching the browser output. Human listening and long-session fatigue remain open.

## Reproduce

Start with `december-cia`, two seats, seed 42, original deck. Move all but the first Player card to discard from the back with `removePlayerDeckCard`. End actions and draw as p1. Record the accepted `CONTINUE` from the exhausted deck and save its presentation at index 6, the draw before 12-06. Both worlds passed `violations`. The earlier campaign is synthetic.

Use Continue → Import a backup → Continue. Draw the card, open Table menu, choose Mute all and Save and leave. Wait 5.4 seconds on the poster. Choose New campaign → Play on one screen and unmute from the Prologue menu. Also try Save and leave without muting within half a second of the draw.

On `4a18889` at 1440×932, the audio clock stopped at 10.768 seconds through the muted wait. After unmuting, 20 scheduled stinger sources still had future starts routed to output. Music duck gain was 0.496. The fast exit left 16 future starts and gain 0.499 in training.

Neon found a second failure on `b8cfc71` when narration and the stinger were both active. Reproduced with about 220 ms from Draw to Table menu and 90 ms to Save and leave. All old sources disconnected. The replacement mixer received a duck target of 1, then 0.5 about 187 ms later as the story left. At 1728×1117 training held at 0.5. At 1440×932 reopening the drawn card held at 0.5 too. The separate music fader read 0.495 throughout both failures.

## With session teardown

Ran the following at 1440×932 with normal motion and 1728×1117 with reduced motion. Neither viewport had document overflow.

| Path | Observed result at both sizes |
| --- | --- |
| Muted wait | Draw scheduled 25 stinger sources. With 20 starts pending, leaving disconnected every old source from output even while the clock stood still. The Prologue stayed muted until unmute. Duck gain stayed at 1 and training produced a signal. |
| Fast exit with narration | Traced targets of 0.5 for the phrase and 0.3 for speech. After leaving, the replacement duck gain received 1 at creation and 1 again during story cleanup 186–203 ms later. Training, Continue on the drawn card and the opening replay frame all held at 1 with no stinger. The restored reading offered Replay line. |
| Repeated starts | The poster was silent. The new score survived the old composer's delayed disconnect. The music fader settled at 0.495 with the default 55% score setting. Repeated transitions shared one context and one recording bank request per page. |
| Hidden exit | Brought another tab forward, confirmed the game was hidden and suspended, then invoked the actual Save and leave button by DOM click in the background. No old source remained routed. Returning to the poster gave zero output and starting training restored music. |
| Replay | End → Step back → Step forward replayed the draw. Switched from 1× through 2× to 4×. Music fell to about 0.163 and duck gain to 0.502. Close replay disconnected the phrase. Training reached 0.495 and 1 respectively. |
| Late recordings and restore | Held the Riviera MP3 request through the draw and exit. Released it in training. The new score started, with no stinger or 0.5 gain target. Continue reopened the drawn 12-06 with Replay line available, no new stinger and duck gain 1. |

Also muted and unmuted during the same draw at 1440×932 without leaving. The phrase resumed, duck gain reached 0.499 and then recovered to 0.996. In Story at both sizes, Start score → Alias Burned changed the live music readout from 100% to 12%, then 50%, then 100%.

All six root checks passed with `bun run` for `lint:ci`, `lint:design`, `lint:arch`, `typecheck`, `test` (182 passed) and `build`.

## Lead integration

Repeated on the built application after `b67c61a` at both sizes using a synthetic original-deck December draw and an instrumented private Chrome profile. With voice and the ending cue active, the menu showed 20 future starts and a music duck target of 0.5. On Save and leave, the old output went from two connections to zero and the new mix started at unity. Confirmed both immediate exit and Mute all → exit → wait over five seconds → New campaign → Play on one screen → Unmute. The suspended context retained scheduled nodes, but their output stayed disconnected and the new lobby's duck gain was 1 in all four runs. Verified graph connections and levels, not speaker delivery.

## Leaving a rehearsal

On `1ebea8f` in built Story & Sound, I played Epilogue and used Home. I repeated with Mute between those inputs. The score was still at a 0.5 duck target on the poster and both output connections were intact. Twenty starts had been scheduled ahead. I saw the same connected output after loading an original December ending in Table & Turns, drawing 12-06, leaving full view and choosing Home during the line.

With the shared debug navigation cleanup, both 1440×932 and 1728×1117 disconnected the old output before reaching the poster. The new one had two connections and a duck target of 1. Started a new one-screen campaign, including after more than five seconds muted in Story. Unmute resumed the clock with the old output disconnected. The December draw in Table also cleared its active voice and cue on the way home. This measured Chrome graph connections, clock and level targets. No acoustic test.

## Reset without leaving Story

In Story & Sound on the built app after `a7ed3e0`, start the score at the sealed December exchange and use Reset. At both laptop sizes the previous sound graph disconnected once. Its two outgoing connections fell to zero. Start score returned. The initial pass missed the new voice playing over the silent score. With sound unlocked, both sizes played Coop automatically and ducked music to 30%. The corrected workbench treats its starting sheet as restored. At both widths Reset now showed No voice and 100%. Replay line started Coop and lowered music to 30%. Previously Reset left both connections running and showed Stop score. This check covers remounting in place, which does not fire a route navigation.
