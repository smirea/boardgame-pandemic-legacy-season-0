# Opening play after the first full campaign

December 13 · Shared turn timing and focus. The positions use private copies and disposable rooms. The original [three-player run](seaside.md) stays separate. Dimensions are CSS pixels.

## Mixed motion in January

Started from the January position after command 96, with Forecast up, Sydney next, Algiers and Hanoi in the active hand. At 1440×932 and 1728×1117 in the built app a reduced-motion host finished the pair, then pressed Draw threat while two normal-motion guests inspected Algiers. Compared the live hand total, active inspection, moving card and text in Orders at each frame.

- Ordinary top card Lagos. Both guests saw two cards at the Forecast lift, three as Sydney moved, four on landing. The next draw prompt appeared at the turn of Lagos (1,731 ms on one guest, following lift at 1,338 ms). The inspection remained open.
- With three agents at the active operative’s location and Peking drawn first, Orders named the Incident after the card landed. The inspection stayed open through the token move. The cover reading then took over.
- Same draw with all Incident tokens spent. Before the fix, both guests lost the inspection as the face-down Threat lifted. On the corrected build Sydney landed at 1,342–1,345 ms. The inspection closed with the mission result at 2,623–2,639 ms. No early result or invented token.
- A second copy started with six cards. A guest opened Algiers at 695 ms, while Sydney was already moving. It closed on landing at 1,572 ms, with the new eight-card hand and the request for Clare to discard.
- With Encoded Messages in place of Forecast the host immediately proposed exchanging Hanoi for Martin’s Peking. Martin accepted before Sydney landed on the other guest. The guest saw two then three, Martin stayed at six, then the Event went to discard, Peking and Hanoi crossed, and the hands settled at three and six. A later transfer can no longer subtract a card from the draw or initial deal.

## Keyboard return across a change of surface

Used January just before its ninth opening draw. Both guests opened Table menu while the host drew the last Threat. Escape returned to the menu button above the Event selection. For the opposite transition, the host proposed Shuffle and deal. A guest agreed, opened Table menu and left it open through the final vote and the deal. Escape used to leave focus on the document. After the fix it focused Table menu beside the live turn. Checked the active element after the fade.

In Table & Turns, used February’s budget with the briefcase deferred. Chose Revisit briefcase, Open, Confirm opening, then opened pocket 19, put the item away and continued from the award. Focus had gone to the document at that point. It now returns to Review upgrades at both sizes. The document stayed within 1440×932 and 1728×1117.

The fixes keep the existing draw, menu, report and booklet transitions. The next ordinary Threat can be drawn on the reveal beat. An Incident or mission outcome waits until its placement finishes. There are no new controls, commands, save fields or input bindings in this change.

## The new opening and signatures

Combined `179e2203` with the shortcut handler, protocol 16, the animated signature and the corner turns at `e64c0f64`. On the Mac’s usual HTTPS development address a stale Vite cache first produced a client error for `pressShortcut`. Restarting that project with `mpm` recompiled the dependency. The same address then opened a fresh One screen Prologue at 1440×932. Repeated at 1728×1117 on a private build.

- Coop spoke over the six linked terms. The Europe note opened with the voice. Next explanation and Escape worked locally. At the larger size the shortcuts sheet opened with `?` and closed with Escape to Soviet agents. Space advanced the two actual readings to setup.
- Set up the board focused the first Threat. Nine Space presses revealed nine Threats and left 39. Shuffle and deal exposed the four temporary cards. Selected Research Assistant and Clinic Planner, used Space on Begin turn, tried the three tips or Skip tour, then drove to Atlanta. Z reversed the drive, restored four actions and returned to the Drive or ferry row. No document overflow. Closing from the tip controls or inside a note could still leave focus on the document.
- Used private copies of an existing three-seat January start in built Table & Turns at both sizes. Clare could look at Martin’s passport but could not sign it. Turned a page, returned with Left and opened the four occupations. Escape returned to Change. On a separate pass Escape before the pen dried left zero signatures and Clare still up. The three completed signatures moved the current seat from Clare to Martin to Nina. Only those three appeared in the chooser. Nina’s signature immediately resumed Coop’s South America briefing and focused Continue. No document overflow.

## Closing a note or a tour

At `0aa157e6` clicking Next explanation and pressing Escape left focus on the document. Skip tour and Got it had the same effect. On the corrected build, exercised Tutorials first at 1440×932 and 1728×1117. Close and Escape from the arrows returned to the highlighted term. Following a term backwards by keyboard reached Close and came back to the term without reopening it. The boundary arrows kept focus and ignored a further press. In the Prologue and January setup examples, Skip tour or Escape returned to Reveal threat with nine left. In the First turn example both completion and skipping returned to Drive or ferry. The panels left with no change to the game.

Repeated in One screen. From a new Prologue at 1440, Escape from the second selected explanation returned to teams. Escape on the tour after going forward and back focused Reveal threat. Space changed nine to eight. In a new direct January start at 1728 with reduced motion, closing the explanation returned to alias. The four signatures moved in order and the last advanced to Coop’s next line. No document overflow.

## January with three people

Hosted a private protocol 16 table at 1728×1117 on `0aa157e6` with both guests at 1440×932. All three rejoined the same January signing as Clare, Martin and Nina. While Clare was signing, the others opened their own passports. Neither could sign ahead. The pages closed to Martin’s seat when Clare finished. Martin returned to the wardrobe through his photo, pinned the rose and signed a new name. All three saw Nina take her turn. Her signature returned all three to Coop, with Continue focused.

Martin advanced to the three questions and Nina opened the form. By keyboard Clare proposed Agree, Disagree, Agree. Martin proposed Disagree, Disagree, Agree. Both proposals survived Martin’s reload. He withdrew, recovered his marks, then joined Nina in agreeing with Clare. All three saw only the agreed answers at setup. Two early votes focused Withdraw. The last vote put focus on Reveal threat for all three. Martin revealed all nine using Space. All three confirmed the deal. Only Clare could begin the turn. A drive and Undo returned her to the row. Nina read Coop’s Notes and the three agreed answers in the two folders.

## Earlier campaign

Rebuilt the 15 game records and the training-to-January transition from private copies of the completed campaign. All 3,237 commands validated and earned the same 460. The digital presentation yielded 3,855 visible positions, down from 4,057 with the mechanical instructions. Prologue had 158 commands and 165 positions, the bridge one and two, January 204 and 225, February 128 and 161, March 296 and 331. These are reconstructed positions, not a timed playthrough.

## Opening Threats and the person who must act

December 13, built from `d6df3366` with the opening draw and Orders changes. Used disposable copies, Table & Turns, One screen and one private room. The two laptop viewports were 1440×932 and 1728×1117. No document scroll at the measured stops.

Before the fix a three-person January room could name Mexico City in a guest’s log before Santiago had even turned over. A player pressed Space four times about 180 ms apart. After the fix, Table & Turns still accepted five fast requests. The first five entries arrived in order alongside their own card faces. A reduced-motion host then requested all nine cards about 160 ms apart while the other two clients played the full travel. Sampled the displayed log and moving card on each animation frame. The slower clients both saw Buenos Aires, Santiago, Peking, Mexico City, Toronto, Washington, Bogotá, Pyongyang and Paris in order. The host reached Paris at 2.05 s, the guests at 6.91 and 6.94 s. Both still showed the first three cities before the first two-agent city. Event funding took focus at 5 of 5 on every client. The remaining count on the draw control tracks outstanding requests, so players can keep drawing. These were deliberate bursts in active tabs. The original report came from a tab returning to the foreground.

In a staged Prologue Incident in Paris, Agent 2’s name stayed above the forced discard on Agent 1’s turn. Selected Jakarta and pressed Enter to confirm. Orders returned to Agent 1 and focused Draw threat. In March, Clare gave Martin Moscow and Martin was over the hand limit. Table & Turns named Martin, with 8 cards and a limit of 7. In a January filing choice the heading was Together.

Checked the [Incident warning](last-incident-warning.md) at rest in March with one token, three cubes in Johannesburg and three agents in Madrid. Orders showed two cities at risk. In One screen, Decks listed Johannesburg at 11% Outbreak and Madrid at 11% Incident. Escape returned to Decks. At the first Event step after the [March budget](discretionary-return.md) in both Table & Turns and One screen, 11 of 11 showed “Deselect 1 Event to return a box.” Deselected One Quiet Night, returned the box and saw 10 of 10 with 0/1 spent.

## First briefing and signed answers

December 13, `fbebc020` plus the reading changes. Checked the built app on both laptop sizes. The new voiced introduction landed in `0fdaaaed`. Five lines put Camp Swampy, MEDUSA, Sabik’s file photo and the red tape promise ahead of the first assignment. In a fresh training campaign Coop’s sign-off went straight to the travel lesson. His notes then arrived with their own line. On a separate direct January start the last line put the same seven questions beside Coop on an Intelligence sheet. A reload kept the questions and Continue went to Create aliases. I checked that position in Table & Turns first and then both fresh One screen starts with Space, ordinary motion at 1440×932 and reduced at 1728×1117. There is no additional reading position or filing command.

Reopened the February and March introductions in One screen at both sizes. Coop’s references to trials and a partial treatment stayed plain. Neither rule is public yet. The [earlier debug observation](tutorial-briefings.md#audit) used an unlocked guide. At the earned point in the staged February setup, Table & Turns showed Algiers, Lagos and Johannesburg on the trial spread. Disrupt trials opened the combined-action explanation and Escape returned focus. On March’s opened box, Tab to Close and Enter returned to “plague flareups” in both Table & Turns and One screen. “Trained as doctors” on the insert opened Treat disease and explained returning one cube. These checks used the first attempt, seed 42, in disposable copies.

In March’s assessment, marked Disagree on question four, opened Personnel, read Agree, Disagree and Disagree on the signed January form, and returned. The checked Disagree radio retained focus. Vote then Continue produced scores 1, 0, 1, 1, settling at 3. The evaluation’s reference to the answers had linked to the Teams van. The corrected sheet linked only Restrictions, which opened the explanation about Operations. Repeated in Table & Turns and One screen at both sizes. See [the separate shared test](assessment-review.md) and the [March rehearsal](march-opening.md).

## Counting cards without giving away the objective

Integrated after `d30b8de4` on December 13. That revision imported both parts of the deck inspection but lacked their source files in a fresh checkout. The isolated typecheck and build first reproduced the missing imports and then passed with the files included. The logic suite passed in both cases.

- January, seed 42, three seats, first actions. In the built Table & Turns and One screen, Decks shows 48 Player cards. The public city groups name 40 unseen cities, including a face-down objective. The note explains why only 39 of these cards are in the draw pile with four Events and five Escalations. Before the correction the lists appeared to total 49. Tab to Map, type Peking and press Enter. City inspection now gives both possible locations and a separate Threat probability. The city list draws on the public locations in game insights and never reads the hidden card.
- March, eight Player cards and 28 Threats. Open the month, read one exposed city and two permanent safehouses, then Escape to March. Open Decks, browse the 14 Threat discards, seven Game end cards and 31 Player discards in turn. Each Escape returned to its own button. A second Escape returned to Decks. Both Incident and Outbreak warnings remained visible.
- Stress case outside the opening. Place 36 agents and 27 cubes in groups of three on cities still in the Threat deck. Leave the top Leningrad Infection known. All 21 distinct risk rows came through in One screen. All four pile buttons passed a point hit check at both sizes. In Table & Turns, Inspect 1 known threat opened the Infection at intensity one and Escape returned to Decks.

These were controlled saves on the built app at 1440×932 and 1728×1117. The document matched the viewport. This pass did not replay a full year or check the new lists on a live observer.

## Opening the guide and getting back to play

December 13, after `3d5b0aad`, including the Field guide and the [replay tools](replay-files.md#the-two-tools-on-the-recorded-cover). Built One screen, fresh campaigns, normal motion at 1440×932 and reduced at 1728×1117.

- Prologue. Follow the opening to Set up the board. Open the Field guide from the tour. Escape returns to the guide button on the tip. Step through all nine current tips. The last has Got it and a back arrow. Got it returned to Reveal threat with nine still left.
- Skip training. Follow all five voiced beats and Create aliases. The signing tour previously had a duplicate Field guide on the shelf, and dismissing the guide or the final tip left focus on the document. The sole visible guide button now resumes on Escape. The third tip offers Got it and the back arrow. Finish it to focus Passport.
- Passport. From the alias field press Enter twice to open the occupation slips. Right kept focus on Research Assistant, Escape returned to Change. Pick Hospital Administrator and sign. Escape during the ordinary pen stroke did not skip the signature. With reduced motion the signature finished before Escape so the board opened, with Return to aliases available. Both reached Player 2, then Coop after the second signature. No spare passport was requested.
- On Coop's next line, press Sound, then ?. Keyboard shortcuts opened after the mixer closed. Escape returned to Sound on both laptops. Document dimensions matched the viewport.

## When the notes are filed

December 13 · B02, B04, D05–06, E01–02, M00–03, T03–05. Built the tracked tree at `e63ba7d4` with this opening change in an isolated copy. Checked 1440×932 and 1728×1117.

- Before the change, selecting Skip training and opening Field files from the January lobby revealed all seven questions, including Sabik’s captivity. The save still carries the automatic filing. The viewer now sees it only when the introduction is in the disclosed reading history. Existing campaigns with the briefing already in their history keep their copy.
- In Story, the new Skip training control opens Coop’s last line beside the questions. His portrait and the spoken text leave the questions readable. In Filed copy the text and questions occupy two pages. Turned to page two. At the preceding line the archived photo and full speech shared a single sheet. The three end dividers had their own warnings. Only the assessment in this comparison carried the explanation of restrictions.
- Started a new two-person One screen game at each width. Checked Intelligence in the January lobby and via Inspect board on all five opening lines. Each time the file was empty. On the next reading it contained one copy under Mission briefing. In the January first turn opened Readings, moved back to the last introductory line, turned to page two, then moved to the photo. The full warning and caption fit beside the photo, and the document did not scroll.
- Resumed a separate synthetic January save at the photograph in a private room. The host at 1728 used reduced motion. A second seat and an observer at 1440 used ordinary motion. The guest advanced to the questions and then to the alias instruction. All three inspected the file at each step. Nothing was filed on the first two beats and the same entry appeared for everyone on the third. Only the players had the advance control.
- In a controlled October game with both corrections unlocked, searching the Field manual for “Back prints” showed October briefing. Prev led to Relapse. Neither heading contained an archive identifier.
- On February’s replacement objective, closing the explanation from inside the printed Exposed city phrase returned focus to that phrase. Choosing Quarantine, tabbing back to the panel, moving to CIA teams, tabbing through a different term and returning to the panel kept CIA teams selected. Closing returned to Quarantine. The same check on the first March box returned to plague flareups on the first sheet and Drawing infection cards on the second. The original inline button had been outside the panel’s immediate parent. These checks used the production controls in the built Table with private staged positions.

The [historical recording comparison](registry-reconciliation.md#boundaries-and-reproduction) is separate from this opening. Verification here covers the printed and spoken text on screen. It does not measure sound or screen reader output.
