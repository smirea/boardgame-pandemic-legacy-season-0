# Briefing field notes · December 12, 2026

The integrated pass adds personnel, discretionary funding, assets and both annual review cues. See the [current totals and follow-up](tutorial-check.md). The rehearsal below records the earlier branch.

Campaign spoilers. T03, B04, G01–03 and G09. Isolated Tutorials rehearsal from base `28b9d24` on `annotate-tutorial-briefings`. On handoff or immediately after compaction, read [AGENTS.md](../../AGENTS.md) in full before resuming.

## Current briefing inventory

December 13 · The [digital edit](../design/digital-readings-progress.md) and the first mission share one five-line introduction. The table below counts the live keys in [briefings.ts](../../apps/ui/src/lib/tutorial/briefings.ts). All five new lines stay plain. February and March teach the trial and treatment rules on the objects that introduce them. The evaluation no longer links the group of people to a Team vehicle.

| Source | Lines | Linked | Plain | Timed phrases | Written phrases |
| --- | ---: | ---: | ---: | ---: | ---: |
| Introduction | 5 | 0 | 5 | 0 | 0 |
| Legacy | 47 | 24 | 23 | 53 | 0 |
| Operations | 9 | 0 | 9 | 0 | 0 |
| Doors | 3 | 2 | 1 | 0 | 2 |
| Boxes | 7 | 7 | 0 | 0 | 15 |
| Total | 71 | 33 | 38 | 53 | 17 |

## Original branch audit

Reviewed the [dialogue entries](../../apps/ui/src/lib/tutorial/briefings.ts) by speaker and line. The 70 keys cover Coop (15), Morris (30), Sabik (8) and the narrator (17). Each plain line has an explicit empty list. The 72 phrases use 25 topics.

| Source | Lines | Linked | Plain | Timed phrases | Written phrases |
| --- | ---: | ---: | ---: | ---: | ---: |
| Legacy | 51 | 25 | 26 | 54 | 0 |
| Operations | 9 | 1 | 8 | 1 | 0 |
| Doors | 3 | 2 | 1 | 0 | 2 |
| Boxes | 7 | 7 | 0 | 0 | 15 |
| Total | 70 | 35 | 35 | 55 | 17 |

Used Bun to read all 70 supplied rows through `storyLine`, `lineKey` and `mentionsIn`. All texts and voice URLs matched the manifest and dispositions. The 59 recorded lines include 26 with notes. Of the 55 cues, 54 use the opening word’s start time in the supplied Whisper base.en alignment. On 07-01 Whisper assigned “increased” zero duration at 5.80 s. FFmpeg measured the preceding pause ending at 5.463 s in the MP3, so the cue starts at 5.48 s. The other 11 lines are written, including the plain instruction on 11-07. No timed data on those lines. The alignments are estimates. The browser checks below sampled playback.

## Reading choices

- Kept Coop’s Prologue and January cues. Only the hostile pieces get the agent icon. Field agents, Agent Sabik, the research team, Morris’s greeting and the team sent into PEARL remain ordinary prose. On sealed 11-04, Sabik is tracking a particular man on the Sydney pursuit objective.
- Checked the [rulebook](../game/rules/rulebook.md), pack and [objective definitions](../../packages/game/src/legacy.ts). Prague, Istanbul, Peking and the laboratory direction are location clues. On 04-02 Coop explicitly asks the table to locate a hidden target and send a van. On 06-02 “handle it personally” leads to site entry. Sabik’s safehouse does not offer the players shelter.
- The April warning concerns personal Symptoms. City exposure follows undisrupted trials. September requires every remaining trial city, so “prevent all of the trials” points to the objective conditions. The usual Disrupt note teaches a one-city minimum. December’s unknown Control Center forbids Identify, so its note explains Acquire.
- The field reports in Operations 60–65 recount past events. The offer on 76 and message on 81 do not teach pursuing, hand management or surveillance. The freight bill on 79 references a debrief without revealing its contents. Door 19 gives budget units. Door 24 gives counter surveillance. Neither outcome reopens the briefcase decision.
- Kept personnel questions, intelligence reports, the destruction instruction and final scoring plain. Coop’s discretionary fund on 03-07 adds Events without changing funding. The free October asset on 10-06 needs no purchase. Neither uses a paid-upgrade tip in the dialogue.

## Built rehearsal

Ran `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (148 passed) and `bun run build`. All passed. Used `bun run start` on port 29241 and `./scripts/ui-playtest-cli.ts` with a disposable seat on `/debug/tutorials`. Used All notes, Reference, Play line, Read silently, Forget tips, state and screenshots. No campaign save.

- At 1440×932, January’s voice showed Acquire targets at 4.5 s. Tab from objectives reached Asia, Enter selected the map and Escape dismissed it. Hovering “send a team” in April brought up Move a team. Continuing mid-voice cleared it. Turning help off removed the links while speech continued. Stopped the June voice, selected site entry and used Tab and Enter for the trial. The two occurrences of “infiltrate” in box 0003 selected Enter a site and Pass security respectively. Door 24 showed the permanent eye reduction.
- At 1728×1117, reset introductions, played January and saw Your alias at 1.3 s. Recalled objectives by keyboard, turned help off and on, then advanced during playback. February showed no trial panel at 11.7 s and showed it at 17.5 s (cue 12.54). Continuing cleared it. Read March and July silently. Re-enabling help restored March’s link without reopening a seen tip. Checked that 10-06 kept the free grant plain in speech and that 11-03 linked the shared phrase in both the original print and adapted caption. Hovered Debrief 104 on Operations 79 and advanced before playback finished.
- Advanced from Morris to Sabik during sealed 12-02 at 1440×932. The [player projection](../../packages/game/src/view.ts) showed only the current side. Resized to 1728×1117 during Sabik’s recording. His independent `#1` cue at 13.70 s had no panel at 13.5 s and showed Mission objectives by the end. Replayed and stopped his clip. Both stage sizes kept the reading controls in view.

## Review and integration

Neon XHigh requested two corrections on `c884ee4`. Removed both links and reran all six checks successfully. In the rebuilt app at both sizes, Door 24 showed its listening bug prose once, with Counter Surveillance available on the sticker instruction. Box 0006 kept “operational security” plain. Selecting “infiltration” explained entry and hovering “Security tokens” in step 2 explained crossing a doorway. Replayed July after the timing adjustment. Satellites changed to Check surveillance first by 5.6 s at 1728×1117 and 5.9 s at 1440×932.

The isolated index allows all topics. The reviewer simulated both campaign branches and found seven forward references correctly withheld until their matching rules arrive. Integrated replay and a human listening pass across all 59 clips remain unverified. Shared topic gaps include September’s all-city trial, discretionary Events, assessments and final scoring. The printed “asset” on 10-06 still opens “Buy an asset” for a free grant. These shared surfaces are outside this data assignment.
