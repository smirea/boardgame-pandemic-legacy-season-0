# Inspecting mission history

December 13, 2026 · C09, B02–04, V04 · `4bb09f71` · Staged campaign spoilers

I used the built table in Chrome with sound muted, a private profile and a separate local server. At 1440×932 and 1728×1117 I opened Table & Turns first, then used Continue → Import a backup → One screen on the poster. The document dimensions matched both viewports.

## Reading the slip

- **Training.** With three seats and seed 42, I used [advanceThroughMonth](../../packages/game/src/scenarios.ts) and kept copies at the first action of each run. During the third Prologue, Tab from Close and Enter changed the previous report from Tokyo on turn 8 to Tokyo on turn 9 with a different cause. The current run stayed visible. Each run had attempt number 1 in the save.
- **January.** I began January after three training runs. Only Prologue and January were available. Clicking a later tile on the board opened January. After the first loss, the retry showed turn 1 above the filed result, funding 5 → 7, 10 turns, four incidents and two escalations. Only the filed January mission counted toward campaign totals.
- **Before and after evaluation.** At the four-seat January postgame milestone I used Inspect board before the debrief and again at 131. The calendar said Mission ended with six turns, seven incidents and two escalations. After the second debrief the mission report disclosed Failing, funding 5 → 7 and the Moscow result. The calendar then showed that result once.
- **December.** The four-seat CIA milestone had 22 filed missions, 213 turns, 99 incidents, 43 escalations and five outbreaks. I opened January from the board and November from December with Left. November had two separate reports. The month controls stayed in place on returning to December. On the three-seat run that included training I reached December with all 13 labels fitting in one row. No score appeared.

## Private inspection and motion handoff

The month heading opens the same inspection as the track. The menu remains on the status line. The manila sheet rises from just below center and fades back over the same camera. Mid-entry I saw partial opacity and about four pixels of travel remaining. With reduced motion the slide was absent. Month changes keep the controls mounted and replace the report in place. Three quick Left presses from December settled on September. Space, Escape and Enter during the transition left one open sheet. Close, click away and Escape returned focus to the date when opened there.

I hosted the December copy, took Agent 1 and approved Agent 2 in a second browser origin. The peer kept November open at 1440×932 during the host's drive to Atlanta. With the sizes swapped the host inspected January and used Undo. The peer still had November selected and focused, then closed to four actions. Covering the board with a shared stage or changing attempts clears the local inspection.

I added a disposable December recording of End actions to the backup and opened Replays after Save and leave. At 1440×932 Right on December wrapped to January at frame 0/1. At 1728×1117 Left on December selected November at 1/1. Only the transport step advanced the recording.

For the [motion inventory](../design/motion.md), GameTable gains one click binding on the month. MissionCalendar adds one radio change and two training report clicks. Net change of four DOM bindings in one additional library component. No new commands or cues.

All six root checks passed with Bun, including 195 tests. These rehearsals used disposable fixtures only. They did not cover every debrief, assistive technology, feedback submission or a network disconnect.

## Private runner recheck after Neon review

I reproduced both findings on `b3fd4f20` with [the UI playtest CLI](../../scripts/ui-playtest-cli.ts). A December calendar exposed no month controls to the runner and `click November` failed. The January calendar opener on turn 4 logged a null table.

After changing the radio appearance and reading the full date wrapper, the built December debug table listed twelve radios. I clicked November by name at 1440×932, then March at 1728×1117. Right selected April. Escape focused the December heading. There was no document scroll.

I used Continue with disposable turn 4 copies from the three-seat run above. The runner exposed both the month and the status line. The calendar opener logged `JANUARY 1962 · First attempt ☰` and `JANUARY 1962 · Retry ☰` with turn 4. Each ledger entry counted three completed turns. The host took the first automatic picture at three. With a second isolated browser on the same retry, rotation took its picture at six. I clicked Prologue and January by name, checked keyboard selection and saw a single focus outline. The six checks passed again, including 195 tests.

## Integrated check after `f7d33066`

In two-seat March (Medusa, seed 42), stage exposed Paris with three cubes. Move its Infection from Game End to the Threat deck with one stratum. In built Table at both sizes, Decks used to report “Paris · 5% outbreak → Paris” with no full neighbors. It now ends at “outbreak”. With London also full, One screen at both sizes gave “Paris · 5% outbreak → London”. The source still counts in the outbreak itself. Only additional cities belong after the arrow.

With October in play at both sizes, opening the date focused October. Left went to September and Escape returned to the October button. See the [accompanying payment and handoff](checkpoint-cost.md#integrated-check-after-f7d33066).
