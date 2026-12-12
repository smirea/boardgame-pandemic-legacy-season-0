# Mission outcomes and the annual record · 2026-12-12

H05–06, H08, D06, M12 and V04, partial. Built `fe56efe` from `a241ab2`. Controlled rehearsal only. Used seed 42, four seats, a private Chrome profile and this worktree’s server. No player saves or earned campaign history. All six checks passed, including 144 logic tests.

## Entry and evaluation

Started with the production sheets in `/debug/table`. On the base revision, staging all objectives hid the reason on both sheets. A December tally said an Infection card was kept for future games. The annual detail omitted the attempt and funding, and the reduced-motion rule left the stamp and score delays intact.

Staged resources and objective states on milestone copies. Used the engine functions below to produce outcomes, set the normal over stack, then ran `CONTINUE` and restored the actual presentation at its tally. Checked both sheets at 1440×932 and 1728×1117, with reduced motion at the larger size. The document matched the viewport. The entry showed the count and reason without a rating. Already failed objectives stayed failed. Active ones stayed unresolved until evaluation. The tally kept the same reason with the recorded stamp.

| Engine path | Observed on both sheets |
| --- | --- |
| `evaluateObjectivesResolved` | All objectives resolved, including mixed results. January 1/2 became Adequate and 5 → 6. May 3/3 stayed at funding 1. |
| `drawTwoPlayerCards` with one left | Cannot draw two Player cards. January 0/2 changed 5 → 7. |
| `addAgentsToCity` and `advanceEscalationStep` | Empty agent supply in London and during Escalation in Shanghai respectively. |
| `resolveIncidentWave` and `resolveDiseaseInfection` with no tokens | London needed an Incident or an Outbreak token. The two causes remained distinct. |
| `resolveDiseaseInfection` without cubes | London on a direct placement, Madrid during an outbreak in London on the chain. |
| `prepareThreatAndBoardSetup` | Starting intensity ran out of cubes in Khartoum. Artificial supply of one for this edge case. |

## Continuity

- Played through Prologue 166 and 150 to the training tally, then saw Replay Prologue and Continue to January with one result. February retained three Infection cards. A crowded December returned six Threat cards and retained one Infection card. New York, San Francisco and Johannesburg received surveillance. São Paulo was already at three. Washington and Buenos Aires gained contamination. No city or card entries appeared for zero changes.
- In May, advanced through 159 and 136. Only the completed delivery carried over. The report kept the original titles and funding at 10. Operations 88 followed the tally in the packet. Restored a checkpoint from the London chain at tally index 2 after advancing to Legacy. Nine results remained and the sticker supply was 11 from 12, with London contaminated once.
- On a copy of the May deck loss, confirmed upkeep for all four players and ran the next setup through the engine. Attempt 2 retained the completed delivery and replaced the failed third objective with Bug Completed Control Center in South America. In the UI the second loss read 159 and 118. The report showed the replacement, with no third attempt offered. Closing upkeep through the engine reached June attempt 1.
- Checked the year against the 1962 game calendar and both 12-08 cards. In December the all-complete CIA and Sabik results each scored −505, including both 25-point entries. Followed the sealed packet through 246, 251, Annual Review, 240 and the final card. Resumed the original branch at Annual Review. Also resumed failing December reviews at −675 and −655. All four reached Finished with no command options, purchase, lobby or retry. These results exercise scoring and presentation, not the preceding confrontation decisions.
- Used Tab, arrows and Shift+Tab on the final record. Visited all 23 attempts, wrapped between December and January, inspected the board and returned to the selected attempt. Four 36-character unbroken aliases fit. The reduced-motion stamp had zero delay and the score had no staged animation. No browser errors on the worktree server.

## Independent review

Gemini 4 Neon XHigh reviewed `a241ab2..a88f7f4` and confirmed the replay integration issue below. Its one in-scope finding was the floated closing label escaping the article when replay omits the menu button. Reproduced on the sealed December replay, then made the article contain its float. At 1440×932 and 1728×1117 the gap between the label and article bounding boxes increased from 13 to 43 pixels and 15 to 51 pixels respectively. The live layout stayed unchanged. Rechecked January attempt 2 by keyboard, replay End, document dimensions and all six repository checks.

## Finished replay integration

In Table & Turns, complete the sealed December packet from a staged all-complete entry. Export the finished copy with its recording. In `/debug/campaign`, use Continue → Import a backup, open on one screen, then Table menu → Save and leave → Replays → December. Frames 0 and 1 show the entry and tally. End reaches 14/14 with the correct score and December selected. The lead enabled local inspection on the final frame. On both laptop sizes the live and replayed calendars selected January by pointer and the second attempt by keyboard. From there, 23 right-arrow presses visited every attempt and wrapped to the initial selection. Inspect board and return kept that choice. Step back and End rebuilt the closing frame with December selected. No command or live menu was exposed there. The document dimensions matched the viewport.
