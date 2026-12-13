# Briefing score and slow replay · December 13, 2026

Partial G04, G09 and B08 on the changes from `a892e441`. Campaign spoilers.

## Reproduction

Used Bun build, the worktree server and UI preview in disposable Chrome profiles. Started in Story & Sound and Table & Turns, then used the poster, one-screen saves, Replays and a local room. Used 1440×932 with normal motion and 1728×1117 with reduced motion. Document heights matched the viewports. No personal saves.

For staged starts use `createSeatedCampaign(2, 42)`, dispatch BEGIN_JANUARY as p1 and repeat `advanceThroughMonth` until the desired month and attempt. Use decline or accept for the November choice. Export the lobby with `toSave` and use Continue → Import a backup → One screen → Continue. Start the month. For training use New campaign → Play on one screen. Observe the built soundscape's syncState, playFoley and playStinger calls, Web Audio buffer starts, clock, music duck and output meter. The period is the requested score. The composer can finish a bar before changing the arrangement.

## Live results at both sizes

The lobby and the first untouched card back kept lobby music. No hint from a future face was needed. During START_GAME the public world still says lobby. Once a page is visible its month supplies the base score. Between pages the most recently filed reading can carry its accent. A retry goes straight to its own month at Briefing complete.

| Action | Result |
| --- | --- |
| Draw 00-01, 03-01 or 10-01 | Prologue, MEDUSA dawn or schism respectively. Box 0001 kept dawn through the lid and delivery. |
| Draw 05-01, tear the budget, draw 05-02, open 0004 | One takeover cue. Confrontation through both tear presses, the destroyed card and the next back. Paranoia from 05-02 through delivery. The May retry used paranoia without takeover. |
| Retire Operations 72 and 73, draw 09-01, open 0003 | Lobby through retirement. Paranoia through lid, tray, tab and false-bottom sound. Infiltration on the box reading and through handling entrance 47. |
| Read 11-01, save and leave on the Operations back, continue and draw | Confrontation on all three surfaces. Restore had unity duck and no new stinger. Only the face of 76 triggered unmask. Reset in Table during the line ended the session and returned to the default Prologue table with unity duck. |
| Start both Decembers | Sealed retirement of 74 and 75 stayed in lobby. Crisis began on 12-01 and continued on the draw between readings. Both sides of sealed 12-02 kept crisis. |
| Draw original and sealed 12-06 | Defeat on the back, one epilogue cue on the face and epilogue through the next draw. Speech ducked to 30%, then the phrase held 50%. |

For the endings use the [exhausted deck rehearsal](session-sound-check.md#reproduce) with both December milestones. Use p1 for original and p2 for sealed. Both had zero violations after End actions, Draw and Continue. Import at presentation index 6.

At 1440×932 I rejected the 05-01 voice request, chose Retry voice with 1.7 s latency and advanced during loading. The budget still had confrontation. Advancing 05-02 during loading left paranoia at the lid. Neither late request replayed takeover. At 1728×1117 Story's Rejoin on the November note kept confrontation. In a separate four-seat local room the 1440 host drew the note. The 1728 guest reloaded on the Operations back with confrontation, no last stinger and unity duck. Drawing as the guest sent unmask to both clients.

## Replay and interruption

Save and leave immediately after drawing 76. Open its four-frame November recording. Cycle speed, choose End, Step back, then Play or Step forward. At both sizes End and backward seek did not dispatch a stinger. At ½× Play advanced after about three seconds. Unmask scheduled seven buffer sources in the sampled burst at each size, with 50% music duck and meter readings of 0.132 and 0.079. At 1× the same step scheduled seven. At 2×, 4× and 8× the step dispatched no stinger. The normal fast replay mix still applies to score and foley.

At 1440, Mute all held the clock at 9.28 seconds and the source count at 31 through the live and half-speed draws. Unmuting after Continue restored the score at unity. At 1728, with browser focus emulation off, bring another tab forward and invoke Step forward in the hidden document. The clock stayed at 5.968 seconds and the source count at 58. Returning showed frame 4 with unity duck and no deferred accent. Repeating the step visibly played the phrase.

**Motion handoff.** No changes to controls, paths or timing. Draw carries the card from the deck to the reading. Tear takes the budget off the table. Opening takes the contents from the tray to their destinations. Audio follows the disclosed position on interruption or rejoin. Only forward cue delivery plays the sting.

All six Bun checks passed (`lint:ci`, `lint:design`, `lint:arch`, `typecheck`, `test` with 204 passing, and `build`). This checks browser signal and staged transitions. Acoustic listening, fatigue, earned endings and a full campaign replay remain outside this pass.

## Deferred briefcase before the opening

Neon found that a lobby reading shared the upcoming game's month and result count. Reproduced on `abb15ffc` in Table & Turns. Opening the deferred briefcase changed the score to crisis on Door 19, back to lobby on dismissal and back to crisis on Operations 74. Destroying the case can also move the table into Legacy setup for counter-surveillance placement before a single Legacy face is visible.

Use the lobby recipe above and the ignored Door 14 staging from the November playtest scenario. Keep 14 open, remove 19 and 24 from opened doors and set door14State to ignored. For a single placement leave one surveillance mark in Paris and clear the rest. All staged worlds passed violations. Choose Revisit briefcase, confirm the choice, peel the pocket, put away its contents, read and start the month.

The corrected score waits for a visible Legacy face from this attempt or the setup handoff. In built Table at 1728×1117, destruction kept lobby through Door 24 and the Paris sticker, then 11-01 and the Operations draw and reading all used confrontation. In one-screen play at the same size, sealed December kept lobby through Door 24, placement, retirements 74 and 75 and the first card back. Crisis started on 12-01. Opening Door 19 on the May retry stayed in lobby until Briefing complete brought in paranoia.

At 1440×932, opening Door 19 before November played the clasp on lobby music. The unopened Legacy card stayed in lobby. Confrontation covered 11-01 through Operations 76 and schism followed at the decision. In the resulting replay, stepping back to frame 3 at ½× kept confrontation at unity. Stepping forward to frame 4 dispatched unmask once and ducked to 50%. All six checks passed again with 204 tests. The briefcase, pocket, sticker and card paths are unchanged.
