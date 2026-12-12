# Debrief field notes

The integrated pass addresses the March gate, Washington condition, D123 navigation, printed cover, Bugs and trial notes. D190 now uses the corrected four-city recording and text. See the [current totals and follow-up](tutorial-check.md). The rehearsal below records the earlier branch.

Campaign spoilers · 12 December 2026 · T03, B04, G01–03, G09 · isolated rehearsal on base `28b9d24`.

## Coverage

Reviewed 153 voiced lines across 152 playable debrief entries. The narrator has 112 lines, Morris 24, Sabik 11 and Coop 6. There are no written-only lines in this set. [The annotations](../../apps/ui/src/lib/tutorial/debriefs.ts) give 80 lines 120 cues across 19 topics. The remaining 73 have explicit empty lists.

Compared the supplied line inventory with the story manifest, speaker, recording, disposition, [printed archive](../game/records/debrief), [rulebook](../game/rules/rulebook.md), [board](../game/board.md), objective definitions and consequences in [legacy.ts](../../packages/game/src/legacy.ts). A Bun inventory pass used the production phrase matcher and `readingForPlayers` projection. All 120 phrases matched the caption and the visible quoted print in order. No repeated phrase needed a later occurrence. D132 links the actual quarantine, leaving the subsequent speculation about a cure plain.

- D157 is a decoy with no dialogue key. D123 and D123#1 are separate, deliberately plain readings. Coop's memo concerns Agent C. Sabik and his value to the agency. Sabik's reply names PEARL before the table has the compound rules. Neither line teaches a hostile piece, a purchased asset or compound navigation.
- D150 distinguishes the operatives from Soviet agents. D131 needs Neutral teams in São Paulo and Santiago. D225 needs Soviet teams in Prague and scratches active aliases. The operative in D137 is a pursuit target. D175's cover story, D198's attaché case and D191's visit to a hotel grant no corresponding cover, briefcase or infiltration action.
- D105 describes a passport sticker. D169 describes exposed cities, with no Symptom cards implied by the population's condition. D182's historical trials, the D206 medical kit, the final evaluations and both epilogues stay free of hints about future or unrelated rules.
- Early Control Centers are targets for teams. The dialogue uses acquisition or identification until satellite rules arrive. Later bugs can explain the separate Disable action. D114, D151 and D229 leave advance clues about later discoveries plain. D192 and D231 affect multiple aliases, so the active-alias cover explanation would give the wrong scope.
- In the original rehearsal, [D190](../game/records/debrief/190.md) said three in the voice and flavor. The erratum and engine use four. The integrated version aligns the two cues to the corrected recording. [D100](../game/records/debrief/100.md) also has a printed three/four discrepancy. Originals retains the source wording.

## Timing and rehearsal

Used local Whisper base.en word starts from the supplied MP3 alignments. 118 cues use aligned starts, including inflections such as “quarantined” transcribed as “quarantine”. Two words had zero duration and shared their timestamp with the following word. FFmpeg silence detection on the recordings placed the end of the preceding pause at 6.978 s for D163 “quarantine” and 1.553 s for D220 “Soviet satellites”. Used 6.98 and 1.55 s. I checked transcripts and the voice clock with selected playback. I did not listen to every clip.

Ran `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (148 passed) and `bun run build`. All passed. Served the build with `bun run start` on port 31241. Used `./scripts/ui-playtest-cli.ts` with a fresh seat on `/debug/tutorials`, All notes → Reference → Play line or Read silently. Neither viewport reported document scroll.

- **1440×932** · D100 opened on Disrupt trials, hovered and selected Asia, then Escape, Tab and Enter recalled Exposed cities. Reopening silently kept the introduction closed and hover still worked. Continue cleared the selection. D150 had no panel at 0.3 s and showed Soviet agents at 3.4 s. Skipping went to D151. D105 recalled Chronic infection. D163 showed Quarantine at 7.2 s and D220 showed Satellites at 1.6 s. Disabling tutorials removed D225's terms. Re-enabling, stepping, dismissing and skipping during replay left no stale note.
- **1728×1117** · After Forget tips, D225 had no panel at 0.3 s. At 3.5, 4.5 and 6.6 s the visible notes were Soviet agents, Teams and Losing cover respectively. D220 supported selection, Escape, Shift+Tab, Tab, Enter, disabling during speech and skipping. Replayed after reload and stopped the voice. Read D164 and D252 silently. The ending stayed plain.

## Review and disclosure

Neon requested changes on `30c7ee4`. I reproduced the disclosure boundaries with Bun using milestone worlds, `readDebrief`, `presentTransition`, `disclosedWorld`, `viewFor` and the production `Guide.allows` at each reading. These were staged observations. After correcting four entries I repeated the projection and inventory passes, all six checks and the four readings in the rebuilt Tutorials index at both sizes.

- In April, Door 44 was still closed at D165 and D193. The spoken phrases now show only the familiar target. D165 leaves the facility's purpose plain and explains acquisition at “planted the bug” (visible at 4.2 s). D193 explains identification at “location of the control center” (visible at 1.1 s). The separate printed instructions in this unrestricted debug index still have their usual rule links.
- February D169 had only rule L. It now links disruption alone. June D190 had F but lacked C. It now links disruption and exposure, with Exposed cities visible at 2.6 s. The new rules arrive with their respective doors.
- For three consecutive staged D105 readings in September the chronic note was unavailable, then available twice. Door 43 is delivered after the first reading. The annotation stays for repeat visits.

## Shared follow-up

March's [first assessment](../game/records/legacy/03-06.md) introduces Restrictions before [Door A](../game/records/legacy/03-08.md). In the March milestone the campaign already held Oversight Required while `Guide.allows("restrictions")` was false. D143 and D228 have cues, but the shared gate suppresses them. Use the disclosed assessment as an earlier trigger. The shared Acquire targets note also says “From anywhere” even when [Operations 50](../game/records/operations/i40.md) requires Washington.

The Tutorials index advances through annotated examples. From D123, **Next line** jumped to the Prologue. Directly selecting `debrief/123#1` showed the correct second voice and text. Verified the split and paged through Sabik's reply independently. In D105's printed instructions, hovering “cover” in “front cover” incorrectly offered Losing cover. This comes from the general rules vocabulary. The spoken phrase opened the correct note.

A dedicated pre-satellite note for Bug stickers could explain their lasting placement. The current options explain the objective or the later action. The generic trial note also omits September's all-cities requirement. Verify those distinctions during the earned campaign. The Tutorials index by itself enables all topics.
