# The table mix · December 12, 2026

Campaign spoilers. Partial G03–04, B08, D07 and V04 on `ab25a6e`. All six checks passed, including 182 tests. Built Bun server, temporary headless Chrome for Testing profiles at 1440×932 and 1728×1117, reduced motion on the larger client. Story & Sound first, then Table & Turns, poster imports, a password-protected local room and Replays. No document overflow observed.

## Two interruptions to fix

- **The epilogue follows you into another campaign.** Import the original December ending at index 6, immediately before 12-06. Draw → Table menu → Save and leave within one second. Speech cut off. Distinct notes played over Home, peaking at 0.12 around two seconds later. Starting another campaign immediately carried them into training with music at 50%. For a slower reproduction at either size, choose Mute all before leaving, wait over five seconds on Home, start a new campaign and unmute. The old phrase resumes in the new lobby. [Leaving](../../apps/ui/src/lib/campaign/Station.svelte) stops voice and score but leaves the [stinger and its hold](../../apps/ui/src/lib/audio/soundscape.svelte.ts) alive.
- **A successful background retry loses keyboard focus.** In Story & Sound block `*riviera*`, Start score, allow the bank with 1,650 ms latency and activate Retry sound or Retry score & effects. Switch tabs during Loading sound. In both sizes and both locations, the button remained `activeElement` while `:focus` was false. Success moved focus to the body through return. In the foreground a failed retry retained focus and success moved it to Master in the [mixer](../../apps/ui/src/lib/audio/AudioMixer.svelte) or Sound in the [footer](../../apps/ui/src/lib/story/StoryScene.svelte).

## What reached the output

The unmodified 48 kHz AudioContext fed its normal destination. A second tab captured the game via `getDisplayMedia` with local playback suppressed. I measured PCM and listened via native model audio input to the first channel of 44.1 kHz stereo captures with gain control, noise suppression and echo cancellation off. One catalog profile used browser processing. No cross-profile loudness comparison, physical device verification, human audition or hour-long comfort assessment. Capture kept Chrome reporting visible, so I used two separate output-muted profiles without capture for real hidden tabs.

- I listened to all six lines at 1×. D123 went from Coop’s Siberia memo, possible summer extraction and “might not make it” to Sabik’s quieter opening and eventual PEARL disclosure. Original 12-02 kept Morris on both sides and held Cooper’s survival until the turn. Sealed 12-02 switched from Morris to Sabik before protective custody. Speech stayed distinct over the score without doubling. Both live briefings used lobby music on both lines. Debug uses the December hint.
- A guest drew sealed 12-02. The guest set Speech speed to ½× while the host muted locally. The host unmuted, replayed Morris at 1× and pressed Next line. Both clients played Sabik. The guest rejoined silently on reload and replayed only Sabik at ½× while the host’s clip passed five seconds. Guest Continue returned both to one card back. In debug, two rapid Next line presses with Hold advances yielded Deliver (1).
- Blocking the bank and voices on live 05-01 left the reading and both retries available. After score recovery, Retry voice → Cancel loading during a 1.8 s delay kept music at full level without late speech. Replay restored Morris without repeating takeover.

## Production triggers

Use `createSeatedCampaign(2, 42)`, BEGIN_JANUARY and `advanceThroughMonth` with each Sabik choice. Save the corresponding [presentation](../../apps/ui/src/lib/session/presentation.ts) immediately before the named step. Use Table fixtures for burns and Prologue grades. Two cases need generated JSON via Table & Turns → Backup → Return to table.

- For D123 import `toSave(fixture("sabik-hq", "Mission").world)` from the [four-seat infiltration fixture](../../apps/ui/src/lib/debug/infiltration.ts). Select Secret Annex → Spend 1 action.
- For Door 24 start from [`debrief({ funding: 9 })`](../../apps/ui/src/routes/debug/box/briefcase.ts), dispatch p1’s `blow-up` decision and import `saveCampaign(after, { ...presentTransition(before, after), index: 2 })`. The filed step leads into the Door 24 reading.

All 13 periods, 13 stingers and 51 foley controls produced signal in debug at both sizes. Restarted the score per period to avoid sampling the previous bar. Observed the [production calls](../../apps/ui/src/lib/session/cueSequencer.svelte.ts) with DevTools function breakpoints that logged and continued. The live checks below include all 13 stingers. A mixed signal alone cannot identify every layer.

| Action or stage | Result at both sizes |
| --- | --- |
| Lobby, Prologue, January, March, May, HQ, October, December, January budget | Lobby, Prologue, espionage, MEDUSA dawn, paranoia, infiltration, schism, crisis and upkeep respectively |
| Advance threat marker in January, draw into January Incident and September Outbreak | Escalation with stamp, Incident after flip with hit, Outbreak after flip with surge and three cube additions |
| Confirm the marked January burn, unseal 0001 and 0003 | Alias Burned with scratch and stamp, Box Reveal with lid, False Bottom with pry |
| Spend one action in Secret Annex, advance D166 to D150 | Objective complete with D123 and confrontation, objective failure with D150 |
| Draw 05-01 and Operations 76 | Takeover and unmask with confrontation. Replay line repeated neither accent |
| Begin successful Prologue debrief, reach failed Prologue and October reports, draw either 12-06 | Victory, defeat and epilogue with matching periods. No early October grade |
| Finish filing doors 14, 19 and 24 | Knock, clasp and blast respectively |

Of the [previously missing calls](sound-check.md), knock and blast now dispatch. I listened to the remaining twelve in the catalog and found no live call for typewriter, deck shuffle, shears, match, acid, security token match, alarm, consensus vote or UI hover, confirm, undo and reject. Live foley coverage remains partial.

## Levels and endurance

- First gesture unlocked audio. Master, speech, score and effects at 51/52/53/54% survived reload. So did mute, voices off and 2× in a separate pass. Defaults restored 80/95/55/85% and speech at 1×. Victory → Incident → D123 gave 30% music under speech, 50% after stopping speech and then full level. Muting during Alias Burned froze the opening 12% dip. Switching to a genuinely hidden tab stopped speech and froze the clock. Only music returned.
- In the first January attempt’s 55-command recording, score gain settled at 0.495 at ½× and 1×, 0.272 at 2× and 0.158 at 4× and 8×. No automatic speech. After cycling back to 1×, Pause → End → Start → Close left zero buffer sources after tails.
- In a warmed burst of 24 Paper Slides, first quarter-second peaks of 0.120 and 0.104 fell to 0.033 and 0.035 at 1–1.25 s. A fresh slide after 2.3 s peaked at 0.112 and 0.118. Six December cycles per size with ten replays, twenty slides and mute/unmute each kept one playing voice per sampled burst. After 113 seconds of audio time, Stop score plus six seconds left zero buffer sources, voices and captured signal. A separate seven-minute muted-browser December run also released all buffer sources.

## Recovery while hidden

In the integrated build after `af44a92`, on Story, block the Riviera recording and trigger playback. Retry once with delivery still blocked. Keep the button focused and allow the file with 1,650 ms latency. Press Enter again and switch tabs during loading. Repeated with the mixer and story footer, each at 1440×932 and 1728×1117, without focus emulation. During all four transfers the original tab was hidden and its control remained the active element even while `:focus` was false. The retry survived failure. On success the mixer handed focus to Master and the footer to Sound before the tab was brought forward. Both controls retained focus on return. This checks keyboard recovery, independently of the stinger finding.
