# Funding at the mission tally

December 13 · H05, H08, M10, M11 and B04 · synthetic saves from `0edcf395`. No earned campaign or remote clients.

[MissionReport](../../apps/ui/src/lib/resolution/MissionReport.svelte) uses [evaluateMonth](../../packages/game/src/legacy.ts) with the recorded failed count. The equation shows the starting funding and the full adjustment. The amount recorded after `adjustFunding` supplies the actual limit when the two totals differ. The report needs no door state, future readings or budget information.

## October attempt two

Use the October play milestone with two seats and seed 42. On a copy set attempt two, funding nine and 14 unopened. Remove 14 and 19 from opened doors and their door readings. Stage deck exhaustion with the first objective complete. Use CONTINUE to prepare a recording and save the tally position. Import it in built Table & Turns first. Return to table and continue to the three objectives.

In One screen import the earlier copy at Mission ended. Begin debrief, advance 128 and 241 and read **Funding 9 + 2 = 11 · capped at 10**. Reload kept Continue focused. Continue, then tear the objectives with two Enters. Only then did the sealed pocket show “Open if funding > 10”. Save and leave, open Replays, seek to the end and step back to 3/6. The calculation returned without the pocket.

In a password-protected local room, assign the two seats to fresh browser identities before import. Both agreed to begin. The host advanced 128, the guest advanced 241 and both saw the same calculation. The guest reloaded, returned to the tally and continued. The host tore the stack. Both saw the sealed pocket.

## Bounds and playback

Checked the built debug report on both displays with these additional staged results.

- Training kept its original message without a funding line.
- January Succeeding showed 5 − 1 = 4, and 1 − 1 = 0 with funding unchanged at the minimum of 1.
- January Adequate showed 5 + 1 = 6, and 10 + 1 = 11 with funding unchanged at the maximum of 10.
- January Failing showed 8 + 2 = 10 without a cap note. October with 14 already opened showed 10 + 2 = 12 and an unchanged maximum of 10.
- Both December branches showed the same 9 + 2 calculation as October without a next mission or spending instruction.

All ten staged worlds passed invariants. Removing optional phaseBefore and phaseAfter from their recorded steps still restored all ten tallies and loaded playback. Imported that October variant in One screen, saved and reopened it in Replays. End showed the same tally at 3/3 on both displays. This checks simulated older metadata, without access to archived campaign recordings.

Chrome used 1440×932 reduced motion and 1728×1117 normal motion. No document scroll or horizontal report overflow at the sampled tallies. All six root checks passed with 223 tests. Build warned about chunk size. No new bindings or controls. The funding text rides on the existing evaluation sheet from debrief to the next handling step. Reload, rejoin and seek restore that sheet at rest. Retry and carry-over disclosure are separate integration work.

## Funding while setting up

Integrated rehearsal on private copies, after `ba7b9e01`. Every reading that adjusts funding now uses the same rule for the campaign and the partially revealed table. The inspection strip shows the current amount during setup. Continue changes it once. An award at the limit can still open Pocket 14 on the next step. The slip now says “capped at 10” after the arithmetic.

- In Table & Turns at 1440×932 and 1728×1117, I started June from the three-player opening with Operations 63 in place of 62 and funding set to six. Escape during 200 showed six. I returned, continued and inspected again before 06-02. Funding was seven. Repeated in One screen at 1440.
- The earned May opening went from three to four after 154, before tearing 05-06, in Table at 1440 and One screen at 1728. In a separate November copy with six funding I declined Sabik and chose the black operative’s Neutral contact. Continuing 11-02 raised funding to eight before the restriction tear at both One screen sizes.
- December’s Jellyfish result (126) changed ten to nine in One screen at both sizes. A staged Pollen result (140) with Door 19 already opened changed nine to ten at 1440. A two-seat CIA run from seed 42 took 209 and went from six to four at 1728. At both sizes the November grade in Table showed the sum 10 + 1 = 11 and the cap. No document overflow.
- Compared disclosure, saved cursors, replay positions and cue boundaries across May 154/121/135/213, June 200, November 11-02 and December 126/120/140/109/209. No funding cue on unchanged branches. Before the annual review the original 3,236 commands and 4,038 positions verified. No changes to wire data or reading order. These setup checks used local clients.
