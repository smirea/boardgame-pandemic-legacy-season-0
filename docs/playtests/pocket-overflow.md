# Pocket 14 during setup and after an Adequate result

December 13 · `674b3253` · MX E01 H05 H08 M06 · Campaign spoilers

**June resumed at 06-02 after the sixth sticker. January carried the sealed case into Spend Budget.** Both groups reached the limit from ten, kept ten and handled 14 once. I found one keyboard focus gap on returning to the shop.

## Reproduce the two starts

Use [milestones](../../packages/game/src/scenarios.ts) with two seats and seed 42. Work on structured clones. Set funding to 10, remove 14, 19 and 24 from openedDoors and their door readings, set door14State to unopened and clear door19BonusPending. Both starts round-tripped through toSave and parseSave with zero violations.

- **June** · Advance may-morris with advanceThroughMonth until the June lobby. Neither 62 nor 63 was filed. Use addIntelCard with 63. The [06-01 handler](../../packages/game/src/legacy.ts) checks 62 first. Leave the next draw at index 66.
- **January** · In january-play mark only Question Soviet Scientists completed. Use endGameNow with “Player deck exhausted” and stackForPhase with over. The deck still has cards. This stages the ending and leaves the engine to grade it.

I ran the built app with `bun run start` on an isolated port. First I imported each backup in Table & Turns and chose Return to table. June at 1440×932 with reduced motion reached the lid after 06-02. January at 1728×1117 with ordinary motion reached the credited shop and spent one on Cairo, leaving seven.

I repeated from the original copies through Continue → Import a backup → Host online with passwords and fresh Chrome contexts. Ada hosted June on the smaller display and January on the larger. Bo joined by code on the other display. In June we left the extra lobby seats before requesting the original seats. In both rooms Ada took Agent 1 and approved Bo for Agent 2.

## June · the report in the file

Both voted to start. Bo drew [We Need to Talk](../game/records/legacy/06-01.md). The print listed 62 → 189, 63 → 200 and neither → 221. Ada continued to Morris and [Debrief 200](../game/records/debrief/200.md), “Raise your funding by 1.” Escape showed Funding 10. Bo reloaded into the same reading with Continue focused. Neither screen had offered a pocket.

Bo pressed Enter. Both focused sealed 14 marked OPEN IF FUNDING > 10. Ada peeled it. Only then did the New Zealand briefcase appear for Table. Bo put it away. The print named 19 for opening, 24 for destruction and reserve for ignoring. Continue revealed the choice. Tab, Down, Tab, Enter registered Ada’s Blow up. Bo still saw himself waiting. His matching confirmation exposed sealed 24. Peeling delivered equipment to Table and six stickers to Board. Filing exposed the instruction to place them immediately.

Ada used Choose city → List destinations. Bo agreed to each proposal. Algiers, Baghdad, Bogotá and Buenos Aires went from one to zero. Cairo went from two to one to zero. Draw card regained focus. Ada drew [06-02](../game/records/legacy/06-02.md). Its instruction to open 0006 preceded Lift the lid and the seal. We unsealed it, pressed the stickers, turned through all three sheets and drew the European trial objective, 06-03.

## January · reserve, then spend

Both agreed to begin debrief. After 195 both reports showed ADEQUATE, Find Agent Sabik failed, **Funding 10 + 1 = 11 · capped at 10** and February next. Continue offered two objectives. Ada’s first Enter armed only her stack. The second tore both cards and exposed sealed 14. Bo peeled, Ada filed and Bo advanced the print. Ada used Tab, Up, Tab, Enter to vote Set aside. Bo agreed. The log said the case was left unopened. We drew 01-06 and the four Events through 01-10, then both agreed to review the budget.

The receipt showed two. Bo chose Revisit briefcase, Space, Tab, Enter. Ada saw his Open vote with only two available. Agreement exposed sealed 19. Bo peeled. Ada reloaded and both returned to Put away with “Cash & opals · +6 units” for this budget. The filed print awarded six and required destruction after spending. Continue returned to eight remaining, including six from the briefcase. Revisit was gone.

**Focus finding.** The first budget entry focused Review upgrades. After the 19 reading the host’s active element was the document body. The debug return also lost the focused button. Bo’s next Tab reached Permanent safehouse after the first purchase. Reported to the lead.

Ada spent one each on Cairo, East Berlin, Havana and Kiev, then two each on Leningrad and Moscow. Moscow retained one mark. Both saw receipt page two of two and zero remaining. Ada voted to finish. Bo saw one approval and confirmed separately. Only then did Tear Cash and opals receive focus. Two Enters brought both to Start February.

## Replay and cursor checks

Each host downloaded a backup, saved and left, opened Replays and stepped through the recording. Positions below are the displayed numbers. January also has a backup immediately before the finish votes.

| Reel | Reading or report | Sealed 14 and choice | Outcome | Return |
| --- | --- | --- | --- | --- |
| June | 06-01 at 2, 200 at 3 | 4 and 8 | 24 sealed at 9, print at 12 | Draw 19, 06-02 at 20, sealed 0006 at 22, sheets 25–27, 06-03 at 29/29 |
| January | 195 at 1, tally at 2, stack intact at 3 and destroyed at 4 | 5 and 9 | Deferred at 10, two units at 21, sealed 19 at 22, award at 23, print at 25 | Eight at 26, seven through zero at 27–34, intact award at 36, destroyed at 37, February at 38/38 |

[Command replay](../../packages/game/src/record.ts) matched all three downloaded worlds by Bun.deepEquals with zero violations. June had one D200 opening note and one reading each for 200, 14 and 24. The [disclosed replay](../../apps/ui/src/lib/session/replay.ts) held Legacy index 67 through the 06-02 reading and 68 through the next draw. The engine had already queued through 06-06 at index 72. The saved presentation at step 8, index 10 stopped playback on 06-03. January recorded one deferred decision, one resolution and eight purchases. Both January exports had opened-19, no pending bonus and 02-01 next. The spent copy had budget 8 and spent 8.

No document scroll at the sampled stops. These were synthetic local rooms. I checked visible disclosure, focus and recording boundaries, without assessing external connectivity, audio, every frame or another month’s spending. All six root checks passed, including 225 tests. Build warned about chunk size.
