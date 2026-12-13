# Sound at the table · December 12, 2026

Campaign spoilers. Partial G04, B05–08, D07 and V04. Built `bb0de15` on `660bdca`. The [earlier mix check](mix-check.md) found 39 of 51 [catalog effects](../../apps/ui/src/lib/audio/foley.ts) bound in play. A static pass over production calls now accounts for 46. The other five stay available in Story & Sound.

## When to listen

| Live effect | Trigger and boundaries |
| --- | --- |
| `deck-shuffle` | Intensify brings the Threat discard back to the deck. Use the public count in the current Intensify entry. A single card or empty pile gets no riffle. This replaces the repeated Escalation accent on that step. |
| `security-token-match` | One chime replaces the pawn tap on a crossing with security slots. Use the previous public room and the accepted entry, even if that room burns the alias. See the [interrupted Office crossing](motion-check.md#a-later-action-during-a-committed-crossing). A payment alone, tunnel, swap, entry or newly revealed symbol cannot establish a match. A group of new discs has one flip sound. |
| `consensus-vote`, `ui-confirm` | The shared Ready sheet leaves for setup or budget on a continuous transition. The final ballot lands in a room. One screen gets the smaller tap. Proposing or withdrawing stays quiet. |
| `ui-undo` | The live board starts reversing and the Undo stack shrinks. A spent Action token can raise the action count without reversing anything. |
| `ui-reject` | The active player explicitly activates an unavailable order with a refusal. Hover, keyboard focus and spectator inspection stay quiet. |
| `typewriter` | A direct text insertion on the alias line. No draft restoration, composition updates, deletion, paste or other fields. |

The compound has no public alarm event for `security-alarm`. A locked route is ordinary information. The desk offers tearing and a cover mark, with no cutting, match lighting or acid handling for `weapon-shears`, `weapon-match` or `weapon-acid`. Keep `ui-hover` off the many inspection targets so players can explore quietly.

## Built rehearsal

Used the worktree Bun server, synthetic backups and disposable Chrome for Testing profiles at 1440×932 and 1728×1117, reduced motion on the larger client. Started in Story & Sound, then used Table & Turns, the poster, Replays and a private two-client room. Traced calls through the original soundscape, Web Audio buffer starts and the mixer's post-limiter analyser. Set Score to zero for isolated effects. Peaks below are sampled absolute values. Main-thread stalls can hide short peaks. Buffer starts identify recordings, while peaks during overlapping cues describe their mix. Speaker listening and long-session comfort remain open.

- All seven effects produced signal in the catalog. For January turn one, two players and seed 4, end actions, draw twice, advance the marker and resolve the bottom card. Import the resulting backup before Intensify. Ten cards moved back. One shuffle started at bank offset 52.64356 s per client. Peaks reached 0.037 and 0.130. In separate hidden tabs at both sizes, a background DOM click on Intensify resolved the same ten cards with the audio context suspended. Returning resumed the clock with no shuffle start.
- Use the [Approach fixture](../../apps/ui/src/lib/debug/infiltration.ts) for Sabik’s HQ, edge hq-1 toward Office. Hover Use action token, focus it and press Enter. Only activation sounded the two knocks. Show Bangkok, Mexico City and Prague. Card flip preceded one match by 1,055 and 563 ms respectively. The same batch flipped the adjacent token and credited the Office reward. Spending the token raised actions from three to four with just the clink. Undo restored three with one Undo and the returning clink. Replacing the table through Backup during the lift left only the initial flip. In Two routes, Tunnel to Greenhouse with Istanbul turned two new discs with one flip and no match.
- In January Forge, open Passport. Typing Ivy then Backspace gave three strikes with peaks of 0.032 and 0.035. No strike on opening.
- Save the final Ready moment of a two-seat Prologue start at seed 42 and the January postgame Continue at seed 1. Restoring the sheet stayed quiet. Set up the board and Review the budget each tapped once. In a private room the host proposed, withdrew and proposed setup again. A guest reloaded to the outstanding proposal and agreed with Enter. Neither provisional state nor rejoin played assent. Each client scheduled one ballot with the filing sound and showed nine opening threats.
- From the poster import a two-player January turn-one recording at seed 42 with two Washington–Atlanta drives each undone. Drive again, mute and undo. The action reversed with no buffer start or late effect on unmute. Save and leave, open Replays, seek End → Start → End and step back. Neither import nor seeking played Undo.
- For both branches use the [December setup recipe](mix-check.md#production-triggers). Before this pass both 12-02 readings played lobby. The first facedown original card kept lobby at both sizes. Drawing 12-01 brought in December crisis. The already read opening keeps that period through the next draw, including on restore. Verified both lines of sealed 12-02 in Table and the original and sealed readings on the smaller and larger poster imports respectively. The score uses the disclosed reading and month, with no branch-specific audio.

No document overflow in sampled states. All six root checks passed with 185 tests. This pass does not certify the later motion integration. Preserve the prior projection on both immediate and deferred overlay deliveries there.

### One rip for the November stack

After `fb19cec7`, B05–08 and G04. Use `november-offer`, three seats and seed 42. Pick either path. In the resulting sequence open the destroy step for the four restrictions at position 3 on decline or 10 on acceptance. Confirm the tear with Enter twice. Observe the starts in the decoded Web Audio bank on the destroyed receipt. Before the fix, decline played four samples at exactly the same audio time, alternating offsets 61.23137 and 60.29509. The board had separated four simultaneous removals before the handler could recognize them as one gesture.

Repeated in built Table & Turns and One screen, both branches, at 1440×932 and 1728×1117. All eight runs started exactly one of those takes and reached the next Legacy draw. The four removals are still present in the timeline. Effects timed to separate flights, outbreaks or the turn handoff retain their own scheduling. This measures actual starts, without an acoustic judgment of the mix.
