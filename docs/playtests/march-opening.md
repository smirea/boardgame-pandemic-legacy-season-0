# March through the April lobby · December 13, 2026

Campaign spoilers. Rehearsal on `0aa157e6` for M03, E01, E11, H05 and T07. The first attempt left a permanent mark even though the retry ended without a single turn Threat draw. Three interaction defects were reported to the lead.

## Findings from independent Neon XHigh review

Reproduced in the built app at 1440×932. These findings apply to the reviewed revision.

1. Select “team” in “Your team’s answers” on 03-06. The van symbol opens instructions for assembling and driving a Team. The sentence refers to the people answering the questionnaire. Compare the [digital text](../../apps/ui/src/lib/story/digital.ts) with the [term matcher](../../apps/ui/src/lib/tutorial/terms.ts).
2. On the first sheet from box 0001, focus Close in the Infection guide and press Enter. Focus falls to the document body when [NotePanel](../../apps/ui/src/lib/tutorial/NotePanel.svelte) disappears. The working Escape path in the passport below uses a different control.
3. In the completed failure recording below, Field files opens at 0/34 and through Inspect board at 18/34. Jump to End at 34/34. The retry lobby still shows Field files, but [Campaign](../../apps/ui/src/lib/game/Campaign.svelte) makes its parent inert and omits Inspect board. Neither route works.

## Starting positions

Use three seats and seed 42 in [scenarios.ts](../../packages/game/src/scenarios.ts). For the lobby, call `createSeatedCampaign(3, 42)`, dispatch BEGIN_JANUARY for p1 and run `advanceThroughMonth` until March. For the turn forks, clone the world from `createMilestoneScenario("march-medusa")`. Give each position a fresh recording with `{ ...toSave(world), record: createRecording(toSave(world)) }`. Import the JSON with Backup in Table & Turns or Continue on the poster. No earned saves.

| Copy | Changes before import |
| --- | --- |
| Treat | Move the active pawn to Leopoldville. Put three Disease cubes there and leave three in supply. |
| Outbreak | Same cubes, pawn in Washington. Keep the first three Player cards. Use `removePlayerDeckCard` to move the rest to discard in order. Splice the Leopoldville Infection from Threat discard and pass it to `pushThreatTopStratum`. |
| Quiet | Original turn one with neutral-1 in Manila and soviet-1 and soviet-2 in Prague. |
| Retry win | Copy the actual redeal from the outbreak run after Begin turn. Place allied-1 in Sydney and the same two Soviet teams in Prague. |

These placements skip travel and assembly. The quiet first attempt still has the three named Infections in discard. For a February with no exposure and the full evaluation matrix see [spring alternatives](spring-check.md#march--recorded-commands).

## Briefing and agreement

In Table & Turns, Enter advanced Coop, lifted the lid and selected sealed 0001. The background T3 preview stalled before the press enabled. Repeated in disposable Chrome. The packet landed and accepted Enter there. Also rehearsed Treat and Undo, the outbreak through the next draw prompt and the quiet Acquire picker in debug.

In One screen and the local room, [03-01](../game/records/legacy/03-01.md) gave Coop’s Prague, manufacturing and treatment lead before the box. The receipt after unsealing listed four Allied Treat stickers, twelve contamination seals, seven outbreak faces, six cubes, the discard and manual entries B, Y, Z, AA and BB. The shared guest opened it and the host pressed the stickers. Both saw the Infection guide. Four sheets led into Coop’s personnel question. By the form, 03-02 showed five possibilities and 03-03 showed Prague 0/2. No target answer or score appeared on the form.

- **One screen.** Reload at unanswered [03-04](../game/records/legacy/03-04.md) returned to question 4. Space, Tab and Enter submitted Agree. Coop’s 03-05 bridge preceded 03-06. Four Agrees scored 2, giving 143 and Operations 50. After the deal, driving to Atlanta left three actions. Hovering Acquire targets explained the Washington requirement.
- **Local room.** Host online from the lobby copy. A guest joined from the local list in seat four. Approved cover requests gave the host 1 and 3 and the guest 2 and 4. The guest selected Disagree with the arrow key and proposed it. The host saw the actual answer before agreeing. The slip scored 1 + 1 + 0 + 1 = 3, then 207 and Operations 51. Only two people voted. Guest readiness stopped at 1 of 2 with Withdraw focused. Host agreement focused Reveal threat with nine left. Stopped shared play there. Both saves filed question 4 before evaluation 1.

In One screen the nine reveals ran from Atlanta to Manila. Rule B then named Algiers, Leopoldville and Khartoum, with 39 Threats left. Funded ten Events and dealt. Opened Carter’s active passport, turned to Regions and back, then opened the Treat explanation. Escape dismissed the note, a second Escape returned focus to Inspect Agent 1. Carter stayed active.

## One screen forks

**Treatment.** Spend 1 action returned focus to Treat. Leopoldville went from three cubes to two, supply from three to four and actions from four to three. Undo restored all three counts and removed the treatment log line.

**Outbreak and loss.** Ended actions, drew Mexico City and Osaka, then the Infection. Leopoldville kept three cubes and gained one outbreak. Johannesburg, Khartoum and Lagos got one each. Algiers followed with an agent. On turn two one Player card remained. End mission showed two unresolved goals and one outbreak before the grade.

[161](../game/records/debrief/161.md) preceded [225](../game/records/debrief/225.md). Manila was in discard by Carter’s foil. Enter selected the mark and a second Enter confirmed. Carter cleared. Reload at Bennett’s Confirm scratch returned to Scratch cover mark 1 on Bennett, presentation index 4. Bennett cleared and Mercer revealed Discard. List discards switched to Agent 3’s hand. Confirmed Peking before the Failing report. Funding stayed at the cap of ten. The report named Leopoldville as contaminated. Eleven seals remained. The three holders each lost one cover, the reserve none.

**First debrief.** [03-07](../game/records/legacy/03-07.md) explained the three extra Event uses separately from funding. For 03-08, pressed A’s page 8 restriction rule, then opened 13 and put away the assets. The saved pool included One Quiet Night from 03-09. Spent the three upgrade points on Carter’s Gunbrella and Mercer’s Black Book. Both sold out. Enter on the initially focused Cancel backed out of review without losing the purchases. Review upgrades → Finish upgrades returned to Replay March.

**Restore and Replay.** The retry went straight to Briefing complete. After nine flips and a default deal, 50 remained, Leopoldville had no cubes and retained contamination. Sydney was face down in the save. After Save and leave, opened the completed first attempt in Replays. At 14/34 Bennett showed Clear. Step forward waited for Agent 3’s scratch at 15/34. Step back restored Bennett. Closing Replay returned focus to Replays. The serialized retry backup matched byte for byte.

**Quiet finishes.** Acquired Manufacturing and Prague from Washington. The first-attempt copy gave Manila to Agent 1 via 205. Chose Leave all agents in place and confirmed at 114. The Succeeding report showed funding ten to nine. All twelve seals remained. Tore both objectives with two presses and stopped at 03-07. The retry copy gave Sydney instead. Declined removal again, saw the same grade and funding change, tore both objectives and went directly to four upgrade points. Forfeited all four. Start April received focus at attempt one. The save recorded one outbreak then zero, eleven seals, three discretionary uses and exactly one entry each for 03-01 through 03-09.

## Additional forks after review

- **Upgraded passport, 1440.** From the retry deal, drove Carter to Atlanta. His identity page showed Gunbrella. Selected the photo to open the wardrobe and pressed Escape. Focus returned to Change outfit. Used the corners through Visas and Regions, where Atlanta carried the ink mark, then ArrowLeft twice. Neon measured a small overlap of the corner and imprint bounds at both sizes. The turns worked.
- **Live Field files, same copy.** Personnel included the evaluation and Operations showed 50 with its Washington restriction. Reserve listed eleven seals and 0 of 3 boxes checked. Opened One Quiet Night and read the skipped Threat step. Searching the manual for “infection cards”, “outbreak”, “contamination” and “put out restrictions” located B, Y, Z, AA, BB and A.
- **Alternate deal, 1728.** Reopened the retry lobby and repeated setup. Spend budget box and One Quiet Night changed 10 of 10 to 11 of 11. Shuffle and deal logged two uses left. The save retained funding ten and all eleven selected Events. This separate deal did not feed the April result.
- **Rule AA, 1728.** Repeated the outbreak fork with the three spare cubes in Johannesburg. Leopoldville gained a disk. A chain reaction was queued for Johannesburg, but placement in Khartoum ended the mission before a second outbreak. Also reached this stop in debug at 1440. Separately, left three cubes in supply and assigned all seven shared disks to incidents in Cairo. The mission ended with “No Outbreak token left for Leopoldville” and zero outbreaks. Stopped both at Begin debrief. Neither run establishes a completed chain. Both wins above declined the optional removal.

## Evidence and limits

Ran `bun run start` on worktree port 29241 after building. Used 1440×932 with ordinary motion for debug, host, live treatment and the retry win. Used 1728×1117 with reduced motion for the guest, solo opening, outbreak, replay and quiet first attempt. Sampled document heights matched the viewports. Checked screenshots of the receipt, question, tally, budget reading and April lobby. No continuous frame or audible mix check. These are overlapping controlled runs, with no claim of a complete shared campaign or every outcome.

[Recording coverage](../../scripts/recording-coverage.ts) verified the solo opening 13/13, host 2/2, treatment through Undo 2/2, quiet report 4/4, Bennett restore 9/9 within the 15/15 failure, redeal 12/12 and staged retry win 7/7. The alternate deal verified 13/13 and both shortage copies verified 4/4 each. Root build, lint:ci, lint:design, lint:arch, typecheck and test passed with 231 tests.
