# Summer alternatives · December 12, 2026

**Full spoilers.** Partial M05–07, E12, G09 and H05–08 on `3cd816c`. Controlled histories from the [May–July deck](../game/records/legacy/), [Operations](../game/records/operations/), [debrief book](../game/records/debrief/) and [rulebook](../game/rules/rulebook.md). No earned campaign or shared saves.

## Findings for the lead

- **June retry loses a discard and changes the chooser.** At [192](../game/records/debrief/192.md) below, black, green and pink each scratched Allied 2 → 3 and Neutral 0 → 1. Unseated white stayed untouched. Green Neutral logged a discard. Agent 2 kept Karachi, Airlift and Warsaw through 204 with no discard prompt, despite the [icon rule](../game/rules/rulebook.md#liabilities-and-getting-burned). After p1 and p3 chose Authorities Watching and Hassled (Soviet) for their Allied aliases, only p1 had options for p3’s pink Neutral liability. [scratchAliasCoverDirect](../../packages/game/src/helpers.ts) selects seat 1 and North America. Moving p3 to Bangkok before debrief still stamped North America. The liability landed on the right page.
- **Undo restored a destroyed card.** Use [81](../game/records/operations/i09.md) on Evasive and Oversight Required in June turn 1. End actions, draw both pairs and start turn 2. Ignored restrictions cleared. Use the last box on Evasive. In Table at 1440, pressed Enter twice to tear Help from Sabik. Call Sabik disappeared, then Undo restored it with one box. Recorded the reversal separately. Duplicate use on the same restriction in one turn was refused.
- **Reading order.** [223](../game/records/debrief/223.md) gives the token before drawing the reports. The table drew and logged both reports before asking for a recipient. [116](../game/records/debrief/116.md) lists 66 then 89. On a double miss Table drew 89 then 66. [108](../game/records/debrief/108.md) went straight to drawing 67 in live play, without tearing the failed objective. The 116 and 177 presentations likewise had no objective tear. [70](../game/records/operations/i20.md) retires both site cards at the beginning of July. The engine marked both destroyed at start, but Table placed both tears between Morris asking questions 10–11 and the answer sheet, after opening 0008.
- **Missing physical steps in recorded presentations.** After [05-06](../game/records/legacy/05-06.md) and 154 the next moment drew 05-07 without tearing 05-06. On June retry, `acquire:jun-1a:istanbul` produced only the [132](../game/records/debrief/132.md) reading. The engine removed the Infection and exposure, but there was no handling step to tear the card or remove the sticker. Checked these sequences in the recording only.

## Controlled starts and recording method

Use [game exports](../../packages/game/src/index.ts). Start `createSeatedCampaign(3, 42)`, p1 `BEGIN_JANUARY`, then `advanceThroughMonth` to the May lobby. Clone, set funding 6 to see changes below the cap, keep three unused discretionary boxes and the earlier Oversight Required. For alternate transmission forks change both `transmissionMethod` and the answer on Intelligence 04-01. Use `START_GAME`, first legal decisions, scale answers 3 unless specified, nine flips, `CONFIRM_EVENTS`, Allied aliases, `BEGIN_TURN`. Skip optional plays. Use the next month's actual deal from each three-objective success below for the next set of forks.

Stage teams and cards **before** each recording. Set each matching team's city, move extra cards from deck with `removePlayerDeckCard`, skip travel and assembly. For losses move all but the first Player card to discard the same way. Use `createGameSession({save: toSave(world)})`, dispatch [option](../../packages/game/src/options.ts) keys below via their commands, record each accepted step with `recordGameStep` and check `violations`. When short, `end-actions` then `draw-cards` exhausted the deck. From over, p1 `CONTINUE`, resolve decisions, `finish-upkeep` for each seat without spending, then start the next game. Save the recording and final `toSave` separately.

```sh
./scripts/recording-coverage.ts --json "$recording" "$end_save"
./scripts/recording-coverage.ts --json "$downloaded_backup"
```

Ran the first command per fork. **97 recordings, 1,435 commands verified**, each with a compared endpoint. Counts include repeated setup and overlapping histories. At **2,348** moment positions from adjacent `recordingFrames`, [presentTransition, saveCampaign, JSON, parseCampaignSave and resumePresentation](../../apps/ui/src/lib/session/presentation.ts) preserved index, current moment and `disclosedWorld`. This compares restoration with the original projection. It cannot establish that every original disclosure was timely. To import a stop, include the record through that command in `saveCampaign(after, pending, record)` with the zero-based index indicated below.

## Recorded outcomes

Ran all eight completion subsets per month. On an isolated first-attempt miss also guessed Buenos Aires, Baghdad or Cairo respectively with one matching team. The actual target went to discard with an unbugged center, just as on exhaustion. Correct guesses gave the card to the acting seat and put a Bug on the center. For each zero-success retry ran all three, first two only and none. The outcome rows list debriefs in observed order. The packet row also names Legacy cards, doors and Events.

| Result | May | June | July |
| --- | --- | --- | --- |
| All three | 146 → 167 → 223 | 104 → 206 → 229 | 141 → 198 → 186 |
| None | 202 → 159 → 136 | 190 → 183 → 111 | 112 → 219 → 125 |
| First packet after tally | 05-08 → 15 → if Failing 177 → Border Security | 06-13 → O, 36, 17, 22 → if Failing 116 → Trial Vaccine → end of part 1 | 07-06 → T, 37, 25, 30 → if Failing 108 → Spectrum Interference |
| Retry all | 146 → 223 → 176 | 104 → 132 → 187 | 141 → 198 → 171 |
| Retry first two | 146 → 223 → 118 | 104 → 132 → 204 | 141 → 198 → 106 |
| Retry none | 148 → 159 → 118 | 211 → 192 → 204 | 232 → 113 → 106 |
| Funding at first deal / retry | 7 / 9 | 6 / 8 | 5 / 7 |
| Funding after retry, all / two / none | 8 / 10 / 10 | 7 / 9 / 10 | 6 / 8 / 9 |

Three successes gave Succeeding, four budget points and funding −1. Two gave Adequate, three points and +1. Zero or one gave Failing, three points and +2 capped at ten. The briefcase had opened earlier. Only first-attempt Failing repeated. Each single success returned completed without a fresh award, hidden card, lead, trial deal or site for that objective. Failed centers became [88](../game/records/operations/ops-88f.md), [66](../game/records/operations/i24.md) or [67](../game/records/operations/i23.md). Use two active teams together in Lima, Bangkok or Algiers. Success bugged the existing center. No repeat of the first packet. In separate retry lobbies p3 `LEAVE` led to two seats and four cards each. Even three second-attempt failures advanced. July continued through 08-01, the Soviet aliases and the August deal.

### May and the June encounter

- Morris replaced Coop at 05-01. Discretion ended. 0004 supplied 12 leads, 12 checkpoints, ten more cubes (16 total) and K/N/X. [05-06](../game/records/legacy/05-06.md) followed the three objectives. Animal Contact → 121 → 5, Airborne → 154 → 7, Saliva → 135 → 5, Waterborne → 213 → 6. Questions 5–7 followed. As in [spring](spring-check.md), the April answer remained filed.
- Airborne, p3 in Washington. Allied 1 Istanbul, Allied 2 Khartoum, Soviet 1 Peking, Neutral 1 Lima. Use `checkpoint:atlanta:sydney`, `drive-team:allied-2:johannesburg`, `acquire:may-3`, `acquire:may-2`. The last lead returned the checkpoint. Both known cities took one action. p1 `give-action-token:seat-1` then `file-report:62` released the finish and destroyed 63. With four tokens per seat and zero left, filing still worked without a grant. Separately undid the paid checkpoint, then acquired the pair. Undo was refused after disclosure.
- [06-01](../game/records/legacy/06-01.md) → [62](../game/records/operations/i28.md) filed → 189 and three boxes of 81, funding 6. For [63](../game/records/operations/i27.md) use Allied 1 for the drive, Allied 2 Istanbul, omit the checkpoint and take the pair before Lima. 200 raised 6 → 7. Completing only the chase and Lima gave 159, no report, 221 and unchanged 8. Only 62 yielded help. All three resumed at 06-02.

### June

- 0006 added P/Q/V. [06-07](../game/records/legacy/06-07.md) waited for 8–9. Restart at the May lobby before 05-07. File 62 using the 63 action order. Start answers 5–9 at one and fill each to five in order until reaching the desired total. 5 and 8 → 122 → [53](../game/records/operations/i37.md), 9 and 16 → 133 → [54](../game/records/operations/i36.md), 17 and 25 → 197 → [55](../game/records/operations/i35.md). Base payments refused. Paid Atlanta plus Osaka to build in Atlanta, Pyongyang/Delhi/Bombay plus Atlanta to identify at a Delhi safehouse, five Allied plus Osaka to assemble in Washington. Forking before each payment and ignoring that restriction via 81 accepted the base cost with no extra action.
- **Separate site approach.** p1 in Mexico City. Allied refused. Neutral `enter-infiltration:sabik-safehouse` revealed 3 only. Exit from Entrance worked. Reveal Bogotá into Front Room, then Jakarta + Lima for 6 + 7 into Basement. Lima alone refused. Cards stayed in hand. Ending in Front Room caused Get Out and one scratch. For [06-04](../game/records/legacy/06-04.md) an Atlanta substitution failed. Discarding three Neutral returned p1 to Mexico City and filed [79](../game/records/operations/i11.md) after 104. On 183 the site left play and returned with hidden security for retry.
- **Three-goal finish.** Stage p1 Neutral in Basement, all three tokens up. Ignore Oversight Required via 81, discard Lagos/Bogotá/Tokyo, `disrupt-trial:jun-1` with Allied Istanbul, `acquire:jun-3` with Neutral Bangkok. On retry after zero successes discard São Paulo/Osaka/Delhi instead, then `acquire:jun-1a:istanbul` with two Allied and `acquire:jun-3a` with two Neutral. [89](../game/records/operations/ops-89f.md) removed Istanbul’s exposure and Infection. A second miss left all four exposed.
- **Trial forks.** Cover the first 1/2/3 of Istanbul, Rome, Paris, London. For four swap London with Madrid from the deck before staging teams, since only three Allied teams exist. Give one Symptom each to p2 and p3. [206](../game/records/debrief/206.md) offered return or decline before 38/G/C → 06-08 → four intensity-one blanks. Returned Mild Paralysis from p2 except on two covered, where both kept their cards. Marked the remaining 3/2/1/0 and destroyed 1/2/3/4 blanks. [190](../game/records/debrief/190.md) marked all four. Both entries say discard three despite [06-03](../game/records/legacy/06-03.md) dealing four. All four went to discard. Retry had four starting cubes and ten Infections in Threat discard including six older ones. O allowed Treatment in Washington and refused it in Atlanta without a safehouse.

### Pursuits and July

- At each May and July attempt, put Escalation 1 and the first City on top. Block Johannesburg–Khartoum or Los Angeles–Atlanta with a checkpoint and the other exits with active teams. `end-actions`, `draw-cards` twice, Increase → Add agents → Intensify → Pursuit gave no spread. Instead omit those teams and add a Tokyo lead, or fill the other eleven leads in pack order on non-Soviet cities. Shanghai and shortage both failed immediately. 202/148/112 returned both supplies to 12. [232](../game/records/debrief/232.md) gives no instruction. Both July retry failures left the checkpoint and surviving leads on the board as Threats began.
- Part 2, 0008 gave 5 tokens, 6 cards, D/W and 12 more cubes (28 total). Paris, Lima and Bangkok put one Satellite each in piles 3–5. Attempt two after missing Algiers had four. Swap Escalation 1 and Asia to the top in that order. Asia launched before Increase, supply 5 → 4, Bangkok 1 → 2. With Asia and Europe instead, Paris stayed capped at 3. Paris refused Disable because unbugged. After both draws and advancing to the next turn, stage the pawn in Bangkok. `disable-satellite` left Europe alone, supply 4, Bangkok 1.
- p2 `drive-team:allied-1:los-angeles` from San Francisco, `remove-agent:buenos-aires` then `remove-agent:east-berlin`. With Soviet Warsaw, Neutral Madrid and Allied Algiers, `acquire:jul-2` then `acquire:jul-3`. [80](../game/records/operations/i10.md) filed after 198 or retry failure 113. First failure 219 alone gave no 80, including an Adequate exit. Questions 10–11 at 3/3 gave 153 in August.
- On each zero-success retry replace the first default funded Event with its new card via `PICK_EVENTS`. Move it to the active hand if still in deck. Border Security placed two Washington checkpoints for p1, one for p2 and let p3 finish. Trial Vaccine removed Istanbul and London cubes. Spectrum Interference returned both satellites in the two-card draw above. Door 30 increased counter-surveillance 10 → 22.

## Built interactions and limits

Ran `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (156 passed) and `bun run build`. Served with `bun run start` at worktree port 35241. Fresh Chrome profile, reduced motion, muted. Sampled document and viewport dimensions matched at 1440×932 and 1728×1117.

- **Table & Turns** at `/debug/table`, full view, isolated imports. Opened 0004 and 0006 at 1728 and 0008 at 1440. At 1440 acquired the May pair, gave p1 the token and chose 63. Spread to 202, and at 1728 to 112. At 1728 walked the site as above, discarded Bogotá/Jakarta/Lima, drew the Leningrad freight bill and checked the pawn and remaining three cards. Advanced 116 to both replacements and tore 70/71, then submitted 1/5 for 10–11. At 1440 submitted 1/1 after 5/5/5, flipped 17 and drew 55. Used the last Help, treated Mild Paralysis, drew Escalation/Asia and separately Asia/Europe, played Spectrum and disabled Asia on another copy. Advanced 113 → 80 → 106.
- **Poster → Continue → Import a backup → One screen.** May after Lima, 1440. Acquired the pair, assigned p1 and filed 62. Reloaded before tearing 63. Began debrief at 3/3, saw 7 → 6, opened 15 and drew Border Security. Placed Code Book on Dr. Carter, reloaded, refunded (4 → 2 → 4) and confirmed. Started June at 1728, reloaded at 189 and drew 81.
- **Live June.** At 1728 disrupted Istanbul only and returned p3’s Difficulty Breathing, leaving p2’s Mild Paralysis. Opened 38, pressed G then C, drew the stock and marked Rome. Reload at 1440 left Paris next. Marked Paris and London and tore one blank. On a separate retry imported after p3’s Allied liability, chose Cipher Decoded for pink Neutral as Agent 1 and reloaded on 204.
- **Live July.** D141 after the Los Angeles drive at 1440. Removed one in Buenos Aires, reloaded at 1728 and removed one in East Berlin. Acquired the pair and drew 80. Separately resumed the zero-success closing command at index 20 at 1440. Opened 30, saw twelve stickers, advanced through 108 and reloaded on 67. Drew Spectrum, verified 22 available and three points. Finished, confirmed, replayed July and flipped the first Threat with Algiers at 0/2.

The second CLI command matched six downloads separately (May 7, June start 1, trial 2, retry 6, July grant 4, retry start 2). Eight of 22 steps came from imported prefixes. The May backup stops at Door 15. The Code Book purchase, reload, refund and confirmation were browser observations only. The June recording starts at `START_GAME`. Neon XHigh independently reproduced the recording and restoration counts and verified the six backups. Counts overlap the controlled cases. These checks cover the listed interactions and selected rule refusals. They do not prove natural reachability, every loss cause, audio, network voting, simultaneous input or peer disclosure.

## Site retirement recheck

After `78d8fa5` the first July, September and Sabik December transitions start with their two retirements. At both 1440×932 and 1728×1117 in built Table, started each month from a three-seat seed 42 lobby, tore Operations 70–71, 72–73 or 74–75, then saw the first Legacy draw. No document overflow. In isolated Continue, tore 70, reloaded and got 71 on both sizes. Tearing 71 led to the July draw and the first line. An old July backup on card 71 reloaded there and proceeded directly to the assessment, without repeating the briefing.

Checked 396 positions from formats 1 through 6 across all three lobbies. Parsed, resumed, saved again, reopened and compared each current moment with the end of its interrupted replay. All matched and had no invariant violations. New transitions retire each card on its tear. An interrupted v1–5 briefing retains its original order through the last step, so players cannot lose an outstanding tear or have to repeat the old briefing.

## Retiring objectives

[Step 1](../game/rules/rulebook.md#1-check-objectives) retires the month after a success, an adequate result or the last attempt. At the report, tear the cards together. A first failure keeps the objectives for a retry, except where a debrief orders a replacement. April retires both together. [June](../game/records/debrief/116.md) replaces a failed Bug objective before the trial, and [September](../game/records/debrief/220.md) uses the same order. Both had previously drawn by objective number. The June regression test checks which cards go and the order of the replacements, independently of their positions on the table.

- Ran both branches through 23 staged attempts each. All 46 mission reports accounted for the right removals. Checked 86 cards across 44 stacks. The save and replay matched at all 88 positions before and after tearing. The two unchanged objectives at a July retry remained in play. A second June failure retired the replacement cards together with the carried objective.
- In the built Box workbench, checked single and grouped loss, cancellation, then keyboard confirmation. At 1440×932 and 1728×1117 the June result retired three cards between report and next draw, including drag and keyboard handling. Followed 06-05 → 66 and 06-03 → 89, reading the replacements before moving on.
- In a separate three-client room on a copy of the June report, one guest advanced the report. All three saw the original stack. A second guest refreshed and confirmed the tear. All reached the same Legacy draw. The earlier game remains untouched. Table protocol 5 carries the additional handling task.
- The v7 cursor schedules these tears for new transitions. Verified 350 v5 and v6 positions across the earlier April, May, June, July and September retry recordings without adding a new stop on restore. Ran `./scripts/recording-coverage.ts --json` on each separately. Combining these independent fixtures as one campaign correctly reports conflicting results. All five matched individually, including the original June and September order.

## Integrated recheck of the June retry

After `057db03`, used the failed safehouse retry at seed 42 with three operatives and the third in Bangkok. The first liability stopped the sequence before green. Green’s Neutral discard belonged to the second seat and took Delhi from seven cards. Pink’s two liability choices belonged to the third seat. Cipher Decoded landed on the Neutral page with Asia printed, leaving the Allied choice intact. The first seat could answer neither green’s discard nor pink’s liability.

- At 1440×932 and 1728×1117, chose the same discard through the list and hand respectively, scratched and confirmed both pink marks and reached the next reading. Both sheets named the alias and affiliation without document scrolling.
- In a separate three-client room, Martin discarded Delhi while both others waited. Nina reloaded on the same Allied circle, placed a liability, scratched the Neutral page and chose Cipher Decoded for Asia. Both other clients named Nina and the target page. The host reloaded at the following reading without another discard or scratch.
- With zero or one eligible cards, the engine left no empty prompt. With only one remaining sticker, the second affected player saw no duplicate offer. An inactive burn returned the holder to Washington with an empty hand, freed the passport and retired the marked page. At both sizes confirmed the burn and continued to the next passport.
- Reopened and replayed all six June and twelve [November](november-check.md) scratch results. The coverage CLI verified all seven commands from two pre-change histories and all eight from the matching new histories. Historical play keeps its original choices and outcomes.

These were controlled saves. June in the continuing campaign ended after the first attempt.

## Integrated recheck of May’s field reports

After `6d83f8f`, used a three-seat May with Istanbul and Peking covered at seed 42. At 1440×932 and 1728×1117, Agent 3 acquired both cities. Debrief 223 led to the recipient choice. Neither report was visible in the history. Assigned the last Action token to Agent 1, drew 62 then 63, filed 62, tabbed to the tear and pressed Enter twice. The game returned to actions without scrolling. With no tokens in supply, Continue on 223 went directly to the Operations deck at both sizes.

Resumed the two new saves and the two older saves immediately after Acquire. Each kept the correct token count, drew each report once, filed 62 and destroyed 63. All fourteen presentation stops on the two new paths matched reload and replay. The coverage CLI verified five old and five new commands separately, plus the 1,482 recorded commands through the ongoing July setup.

## Burns during the inquiry and the June penalty

After `eb7323a`, repeated the three-seat June retry and November inquiry at seed 42 with deliberate changes to the next marks. These were rehearsal copies. The earned June attempt never reached 192.

- Put green in Bangkok using Neutral. Set Allied to its flame and Neutral to a liability. With a Suitcase on Neutral, Agent 2 could protect the page or turn the next mark over. At both 1440×932 and 1728×1117, continued a backup at the Suitcase question, rubbed the third mark, chose Tracked for Asia and confirmed. A separate run protected the page. With a discard instead, chose Scramble Teams and checked the pile while the next holder was scratching.
- Set both green pages to flames and repeated with each identity active. In the built Table at both sizes, resumed on Allied 10. Rubbed, continued to Neutral 8, rubbed and continued to the pink booklet. Both burns had their own reveal. Esc and Inspect Agent 2 showed Washington and 0/7 cards. On the second reveal the pawn had still been in Bangkok. The hand was discarded once.
- Before the November deal, set black Allied to its last mark and declined with Help still available. After the opening Threats and Event vote, Alex Novak and Viktor Orlov were offered. Selected one on each laptop. No temporary identity was forced.
- In the Langley Briefing Room, took One Quiet Night and used both Suitcase protections. In both windows the receipt named the Event, the two protections showed 1/3 then 2/3, and the next prompt was the 8/7 overflow. No cover was lost.

Seven new recordings exercised 23 commands and 278 presentation positions, including saves on both sides of a decision and intermediate replay frames. The coverage CLI verified 36 of 36 commands including six older or compatibility samples. Those include the previous immediate returns, the earlier simultaneous penalty and the obsolete Langley receipt. Reran all 1,699 commands through July's archived result. No live multiplayer claim for these staged burns.


## One return per booklet

The June retry can burn both of the green operative's pages. Declining the Suitcase at the second mark used to leave a return on the stack after the pawn moved. An artificial third page also exposed a duplicate return. Soviet identities arrive in August in campaign play. The third page here is a stress case for the booklet rule.

After `139bca0`, checked 28 combinations of active page, two or three issued pages, protection, and a final clear, discard, liability or flame. Each sent the holder to Washington once. The disclosed worlds after returning reopened cleanly, including after answering a decision. Three new recordings exercised seven commands and 139 presentation positions. The recording CLI verified all eight commands including an earlier recording.

At 1440×932 and 1728×1117, declined the Suitcase in Table, rubbed Neutral 8 and continued to pink 2. In the built campaign client, resumed a staged three-page backup before the second flame. Rubbed through the last two marks and continued to pink 2. In both cases the board showed Agent 2 in Washington with no cards. Neither viewport scrolled.

## The first burned page after a pause

A June retry with two or three issued pages, green Allied on its flame and green Neutral active with a Suitcase in Bangkok. After D192 burned Allied, accepting or declining protection on Neutral could leave another page to scratch. The final discard was right, but the disclosed log credited the last scratch. The first two-page decline showed Neutral and the three-page case showed Soviet.

After `0a037ea` I repeated both choices on both booklets. All four recordings and the pending pink scratches attributed the discard to green Allied. The 28 earlier combinations still gave one return, with no stale return frame. In two built one-screen sessions at 1440×932 and 1728×1117 I reopened the interrupted three-page case at pink mark 2. Escape showed Dr. Bennett discarding New York, Scramble Teams and Bangkok in the public log. The earlier build showed Ada, whose page had stayed intact.
