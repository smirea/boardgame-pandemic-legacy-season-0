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
