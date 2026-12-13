# Archived Legacy wording · D05–06, P08

December 13, 2026. Controlled rehearsals only. No campaign saves or player profiles.

The recording engine sets `RecordedRules.codedLegacyText` on the individual command whose patch contains an old Relapse note, Full Agent Status funding reason or Sabik decision source. The engine reconstructs the old wording from constants while calculating effects normally. The decision keeps its source until answered. A reveal logged against an archived decision does not opt a new checkpoint into the old wording. The save format and strict comparison are unchanged.

## Reproduction

I exported the game package from `0c8a9122^` and ran its engine with three seats and seed 42. I recorded each command with `recordGameStep` and ran `./scripts/recording-coverage.ts` separately on each file. I repeated the same scenarios with the current engine. Before the fix the archived September runs stopped at step 65 on log entry 95. November stopped at step 0 on log entry 6 or stack frame 7’s decision source.

| Starting milestone and choice | Archived commands verified | Current commands verified |
| --- | ---: | ---: |
| September PEARL, one chronic infection per passport, force loss through upkeep | 69/69 | 69/69 |
| Same with no chronic infections | 69/69 | 69/69 |
| November offer, decline at funding 4 | 1/1 | 1/1 |
| Decline at 9 with funding capped | 1/1 | 1/1 |
| Decline at 9 with Door 14 unopened, then answer | 2/2 | 2/2 |
| Accept, reveal four tokens, place a free checkpoint | 6/6 | 6/6 |

I also compared command replay with the last patch frame on all six archived files. Reopening November after step 1 or step 5 and recording the remaining choices with the current engine verified 6/6 each and matched both embedded end saves. Adding a character to the archived decision source or changing the reported funding total from 6 to 7 still failed at the altered field.

## Built Table & Turns

In an isolated preview at 1440×932 and 1728×1117 I imported the mixed backup resumed after step 1, selected step 5 and chose **Play from this step**. **Choose route → List destinations → Atlanta → Los Angeles → Confirm** opened Sabik’s next briefing and logged the checkpoint under his Australian Contact without a code. Document dimensions matched both viewports. At 1728 I also restored step 1 and saw four reveals available. I did not complete that separate token interaction in the UI. The CLI exercised all four reveals.

All six root checks passed, including 234 logic tests. The new recording test checks whole-world equality across the archived offer and the resumed reveals.
