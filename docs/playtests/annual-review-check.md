# Annual review · M13 · 13 December 2026

Full spoilers. Built from the changes to `5a746611` with `bun run build`. Used a fresh Chrome profile, worktree API and UI preview, Table & Turns first, then Continue → Import a backup → One screen and Replays → End. Only synthetic saves were used. Each recording covers the closing command and its presentation.

## Rehearsal

Staged the four-seat CIA finale to reproduce the missing grade and the line of unlabelled names. Prepared copies of the seed 42 December CIA milestone with the player deck exhausted, varying prior results and city marks. Let the engine resolve December and select the reading. Checked against both [12-08](../game/records/legacy/12-08.md) and [sealed 12-08](../game/records/legacy/sealed-12-08.md).

| Score | Completed review | Prior history |
| ---: | --- | --- |
| 895 | [Exemplary · 236](../game/records/debrief/236.md) | Eleven successes |
| 770 | [Expectations exceeded · 237](../game/records/debrief/237.md) | Ten successes, November failed twice |
| 460 | [Adequate · 238](../game/records/debrief/238.md) | One success and nine adequate results, including a March recovery. October failed twice |
| 395 | [Poor · 239](../game/records/debrief/239.md) | Seven successes, four months failed twice |
| −690 | [No evaluation · 240](../game/records/debrief/240.md) | Eleven months failed twice, 17 Exposed and four Contaminated cities |

- At 460 the sheet named March, October and December under 3 × −40. Only October appeared on the failed retries line at zero. Reloading the tally restored 460 without the CIA grade. Continuing read 238. After the deck warning, the spread kept both 460 and Adequate. Reload restored the completed review. In Replay, stepping back from 19/19 passed the warning, draw and reading. At 15/19 the score was visible again without the grade or a 238 accessibility label.
- At −690 all twelve months appeared under the first failures. The eleven retries ended with November. Selected January with four 36-character aliases, including unbroken names. Two rapid Left presses wrapped through December to November attempt 2. The historical seat rows showed no passport for the unrecorded burned name and temporary Red Army Doctor, then the pink and white passports with their filed aliases. Escape opened the board and returned to the same selection.
- Checked 1440×932 and 1728×1117 with no document overflow. Both sheets cleared the replay controls. Ordinary tally rows started 90 ms apart and the total at 760 ms. Reduced motion showed the tally immediately. The failure detail travels with its existing row. The grade sits below the total on the final sheet. Attempt changes replace the entry in place. There is no new input or transfer.

The preceding mission report still said “Repeat December” on this base. The closing cards proceeded to the annual review. The report and future storage of burned aliases are separate work.

## Integrated completed save

I loaded a private copy of the completed three-person campaign in the built Table debug at both laptop sizes. The review listed August, October and December as failed first attempts and October as the zero-point retry. It showed 460, Adequate and Debrief 238. Escape twice went to Inspect board and back with focus on Table menu. There was no document overflow. This save still said “Burned · name unrecorded” although the December log identifies the surrendered page.

## A returned passport in the record

On the old December result the green seat still had `passport: null` and `alias: "Burned"`. The black seat showed the temporary role. Both losses have a matching page and seat in the log. On a copy I submitted the original last Continue again. The result now keeps the first surrendered page’s passport and name alongside any replacement. A saved record with the old patch still verifies exactly. Its displayed result can recover both names from the same attempt’s log, leaving the underlying record unchanged. Earlier results without a matching log keep the explicit unknown-name label.

- Ran the 16 original recordings again. All 3,237 commands verified and all 4,057 positions reconstructed. In the new December recording the reloaded and replayed worlds agreed at 460. Six malformed surrender records were refused, including missing names and invalid colors.
- In built Table debug and One screen at 1440×932 and 1728×1117 the original and rebuilt last results showed Viktor Orlov burned and then Medical Conference Coordinator, Elena Morozova burned and Felix Marlowe still assigned. A separate 23-attempt debug stress case put four 36-character names and long temporary roles on the same sheet. The sheet stayed between y13–918 and y17–1099, with no horizontal overflow.
- At the last card I measured about 1.07 s of “Turn paused” while six cards went back from Game End. The board now says Campaign complete and Returning the last cards throughout that transfer. Continue brought back the review and focused Table menu. Escape showed Annual review and 460 on the board. A second Escape restored focus. In One screen with reduced motion the return took about 340 ms. Replay 239 → 240 at the smaller size with ordinary motion and at the larger with reduced motion took about 1 s and 253 ms. The underlying play area was inert under the completed sheet. Existing movement and inputs are unchanged.

The January logic regression covers a surrender with and without a temporary replacement and recovery from an older saved result. Shared live play was outside this recheck.

## Distinguishing a page scratched before the deal

The first named version could pick a page burned during November’s Internal Inquiry. In `november-offer` with three seats and seed 42, kept two help boxes, named the black Allied and Neutral pages Aster and Claire, and put the Allied page on a flame and other pages on blanks. Declined the offer. Aster burned before the opening Threats. Kept the booklet, dealt and chose Claire. Staged a burn of that active alias after Begin turn and a short-deck ending, then submitted Continue. The old result named Aster. It now names Claire.

Old and new one-command recordings exactly reproduced their own stored worlds and their 15 playback positions. When the matching November log is still available the displayed result recovers Claire in both. A recording cannot source a name from an unrelated session. There is no way to reconstruct a bad label from a previous attempt whose log is already gone. The June two-flame penalty still records the first returned page (Dr. Bennett) only once.

Advanced the new synthetic save through another November and December. Verified the 78-command recording and all 131 positions. Selected November, attempt 1 in built Table, One screen and on three connected clients at 1440×932 and 1728×1117. The black seat read Claire · Burned, retained the selected attempt and had no document overflow. Reran all 16 original recordings, 3,237 commands and 4,057 positions, with the same 460-point finish. No new inputs or motion.

## Closing an older game

The earlier fix recovered the right name while the current attempt’s log existed. Reproduced a second loss on `df168897`. Import an older November upkeep after a pre-deal Allied burn (Aster), then an in-play Neutral surrender (Claire). Review upgrades and finish. The stored November retry returned to the lobby with Aster on the first result, even though the prior view had recovered Claire.

Repeated in One screen at 1440×932 and 1728×1117 with both that backup and an unnamed version. After the last upgrade confirmation the game field was empty and the durable result named Claire in all four saves. Only the matched final result is eligible. Without its original log there is no inference for a past month. Replayed all three forms (unnamed, pre-deal name and current name) exactly after resuming. A recording already closed before the fix still verified with Aster and no changes to its stored outcome. All 16 recordings from the first earned campaign remained exact across 3,237 commands and 4,057 positions. The January logic check now also closes the restored attempt to ensure both returned passport names survive a temporary assignment and the end of the game.
