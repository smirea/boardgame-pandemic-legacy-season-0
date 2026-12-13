# Motion rehearsal

Synthetic fixtures only. Built with `bun run build` and served by `bun run start` on worktree port 24241 in an isolated browser profile. No campaign history imported. The branch starts at `139bca0`. The score recovery checks include the lead's audio changes from `01a0497`.

## Story and handoff

- At 1440×932 started the four-seat Prologue from Table & Turns. The deck moved into the center. Drawing moved the back toward the reading and turned it edge-on before the face opened. The first portrait moved from x=965 to x=688. Continue sent it out past x=918 at 134 ms. The departing portrait and dialogue were inert. Only the next deck remained.
- In Story & Sound stepped through both lines of the sealed December briefing. At 67 ms the outgoing leaf had turned 66° while the new leaf remained edge-on. At 166 ms the new face was opening at 70°. After settlement only the new portrait, line and reading remained. This checkout does not contain the lead's split recording for the other printing.
- At 1728×1117, debrief 123 moved from the memorandum to dialogue. The arriving portrait went from x=1238 to x=1044. Reduced motion showed the final reading at full opacity with no translation. Neither laptop had document overflow.
- At 1440×932 held portrait decoding until the loading notice appeared, switched readings and released the old decode. No late portrait appeared. Rejoin displayed the current card at rest. No uncaught errors in the observed transitions.
- At each size returned 503 for the score request before the first gesture. Pressing Enter on Retry score & effects kept focus on that button through a second failure. With the request restored, Enter moved focus to Sound. Before the fix both outcomes left focus on the body.

These observations cover the named transitions. They do not certify every recording, device audio output or every campaign branch.

## First integrated story pass

At `80073b1` I resumed a staged older original December presentation in the built app at 1440×932 and 1728×1117. Before Next line the accessible page had the mission briefing only. Afterward the reverse and its voice were current. At 1440 the old 640 px leaf narrowed through 467 and 114 px. The reverse stayed edge-on until the fold, then widened through 119 and 606 px. Morris stayed at x=688 throughout. The first outgoing caption retained its words while the next came in. No outgoing copy remained at rest.

In Story & Sound, Debrief 123 changed from Cooper's memo to Sabik. At 1440 Sabik passed x=1010 and 919 on the way to x=870. At 1728 he passed x=1213 and 1104 on the way to x=1044. Both reduced-motion runs reached the same second line with no departing copies. The document fit both viewports throughout the sampled states. The transport itself still changed columns in one frame. The animation owner has those measurements for the next pass. This covers these interactions only.

## Showing a card and keeping it

The live and replay path for a public payment now uses `cards-revealed`. It names the payer and only the City cards shown for the action. Protocol 9 carries this cue. An imported recording without a command has no payment to infer. A quiet restoration does not replay the gesture.

Seven independent one-command recordings passed the coverage CLI. Live and replay both showed Toronto before the Allied flight, the three selected regional cards for the Electrician and the three kept cards when Evasive took the fourth. They showed Moscow on the first step of a six-stop infiltration presentation before the first scratch. An ordinary Identify, a flight to Mexico City and a flight under Unpredictable produced no kept-card cue. At both laptop sizes, Toronto → Use card → Commercial flight → Spend 1 action in a built one-screen game kept the card in the hand, moved the operative from Atlanta, and Undo returned the operative. The measured hand lift still needs integration and a remote check.

At debrief 123 the lead saw the transport strip jump from the centered memo to the right-hand conversation. With a shared column, at 1440×932 the strip stayed at x=870 and Next line became Continue at the same x=1264, y=806 and width 128. At 1728×1117 the strip stayed at x=1044 and the button stayed at x=1517, y=966 and width 154.

## Infiltration

Used the site fixtures from `ce8e430` with Slow motion, Computer, Door 2 and Spend 1 action. At both laptop sizes the portrait started about 21% of the sheet height from its destination. The flap was still shut, no path had the legal highlight, the footer result was hidden and the new room had no current mark. After the crossing and security turn, Gatehouse was current, the new path was highlighted and the result was visible. At 1440×932 Replay as spectator showed the same early state. Reduced motion showed the final state immediately. The active commands stayed available. This checks timing, separate from whether a settled refusal should include a given symbol.

## The August crossing

On the integrated build after `dbb4afc`, I used isolated copies of the position before August Turn 8's second crossing. At 1440×932 and 1728×1117 I clicked Secret Annex, Leningrad, Spend 1 action. Both passage labels started at Face down + Face down. Frame samples found no legal highlight or missing-match explanation while crossing. Both faces were visible before the refusal named #1 and #8. At rest the refusal was correct.

In the Infiltration index at both sizes, Slow motion and Computer let Osaka cross Door 2. The Door 3 highlight waited for the crossing to finish. Without the Computer the refusal named #5. Rule R let Santiago cross by itself. In Story & Sound, Next line and Continue now share one position through Debrief 123. Neither check produced document overflow.

## Board and hands

- At 1440×932 in Table & Turns, flew from Washington to Los Angeles and undid the flight, restoring four actions. Ended actions, drew Cover of Darkness from x=729 at width 70 to x=631 at width 208 and watched it settle face up at x=918. On the second draw the existing card shifted from x=551 to x=430. The new slot remained hidden until arrival. Quick Threat inputs showed Paris, then Saigon. Turn 2 started without an in-flight card or a hidden arrival.
- At 1728×1117 opened the crowded December CIA fixture, focused a teammate's first card, used Enter to inspect Difficulty Breathing and Escape to return. Document height remained 1117.
- With the public cue from `ab25a6e`, used a commercial flight in the 1728×1117 Prologue. Los Angeles began at x=805 y=896 width 140, reached x=675 y=592 width 205, then returned to the same slot. Undo during the hold reversed the lift to x=805 y=896 and released the slot.
- In two isolated Campaign windows at 1440×932, hosted and joined a room, voted to start, advanced readings from both seats, approved setup, revealed all nine Threats, voted to deal and chose temporary identities. From Reed's reduced-motion window, used San Francisco for a commercial flight. The face held still at width 171. Lane saw the same face lift from Reed's small stack, hold at x=563 y=219 width 171 and return. The underlying print stayed hidden during the lift. Undo restored Washington. No lingering reserved slots. Sent a chat message from Lane and read it as Reed. Document height remained 932. No browser errors in these interactions.

## Integrated payment and handoff

On the build after `5fde0fc`, used three separate browsers in a private local room. Clare at 1728×1117 paid Madrid for Evasive. Only London, Rome and Moscow went up together. Nina's 1440×932 view showed them lifting from the top teammate stack to widths of 180 px across the table, then returning to the stack. They were together for all 33 frames in which they were visible. Martin's reduced-motion client held the three at their reading positions for about 150 ms without travel. No extra showing, hidden or in-flight nodes remained. All three saw the same three retained cards.

One screen at 1728×1117, Atlanta → Toronto. The revealed card moved from x=517 (141 px wide) through x=670 (216 px wide), then returned to x=517. Its hand artwork was hidden during the flight. At 1440×932 I used Undo during the same lift. The card ended at x=430, its starting x, Atlanta was restored and the artwork was visible. No residual overlays or document scroll.

On the same build I used Enter to disable a satellite at both sizes. Focus moved to Place checkpoint. Rapid Enter presses followed End actions, both Player draws, both Threats and Begin turn to the next agent's Drive or ferry button. Enter then focused Atlanta. Escape returned to the originating order. The earlier flights settled without a stranded hand card.

## Replay

Reopened Card rehearsal in the isolated Campaign recording library. End jumped to 27/27 with no held or traveling cards. At 1440×932 stepped back twice to frame 25 and advanced one step. San Francisco lifted from x=671 y=701 width 117 toward x=568 y=465 width 160. Stepping back during the hold cleared the traveling face and slot mask immediately. At 1728×1117 advanced again, saw the same card mid-lift, then jumped to Start and found no remaining flight. Document height was 1117.

## Booklets and fitting

At 1728×1117 in Passports chose the second of three covers. The new spread opened from x=17 to x=285. The old one closed from x=285 to x=25 and left the DOM. Reversing a visa page used the partially folded leaf. At 1440×932 switched from the first to the third booklet and immediately back. Only the Allied spread and the withdrawing Soviet copy remained during the reversal.

At 1728×1117 in Wardrobe switched to the white operative. The incoming mirror went from x=−112 to zero while the old drawing slid away. Chose Glacier, toggled Close-up, opened Passport from the upper-right button and watched the page move from x=1552 through x=440 to its open position. Chose Research Assistant, changed the practice alias and signed. The next operative appeared with the signed indicator retained. At 1440×932 selected the black operative, opened the occupation picker, dismissed it with Escape, and signed. The page was 932 px tall with one recorded signature.

After the first pass the lead found that signing removed the editor immediately. In the revised 1440×932 Wardrobe the editor retired from x=84 through 408 and 544, then disappeared. In the 1728×1117 live January forge, Sign alias retired the spread from x=101 through 460 and 615 toward the first signed seat, then removed it at 233 ms. Focus was on Agent 2.

### Integrated January return

In the built app at both laptop sizes, opened the same three-person January signing in two isolated solo games. Chose Aviator, opened Passport, then signed. The editor expanded from the passport button. On the first build it disappeared as soon as the next signer took over. After integrating `ccb7f6a` the outgoing sheet stayed inert for all 14 sampled frames at each size. At 1440 its left edge traveled from 49 to 623 pixels and its width from 1,342 to 55 pixels. At 1728 it traveled from 60 to 748 pixels and shrank from 1,608 to 66 pixels. In both cases focus passed to Martin, the next signer. Nothing scrolled. The separate problem with an unsigned reserve monopolizing a portrait is still open.

## Orders, files and resolution

At 1440×932 clicked Los Angeles. The inspected face entered at x=670 and moved through 559 and 478 to x=379 in 233 ms. Use card showed the commercial flight cost. Escaped, opened Field files, searched the Field manual for “flight”, chose Commercial flight at 52/105, paged to Unrecorded flight at 53/105 and closed back to the Field files trigger. Played A Holdover from the War on Paris and saw the safehouse entry in the action log and one card left in the acting hand.

At each size staged January with all objectives complete. Began debrief, inspected the SUCCEEDING report, tore both objectives with two Enter presses, drew through the end-of-month instructions, entered the budget, placed a Tracking Device with Dr. Carter, refunded, confirmed the finish and arrived in February. At 1728×1117 the refund slip left the ledger at x=1241 and traveled back through 783 and 473 to the catalog at x=213, restoring five points. Refined local purchases to start at the passport's active placement strip when present. At 1440×932 the new receipt traveled from the strip through x=888, 941 and 981 to x=1028.

### Integrated orders and refunds

Reopened a two-seat January budget in the built game at both sizes. Chose Tracking Device, selected Dr. Carter and placed the asset. The receipt moved from x=904 to 1,034 at 1440 and from 1,083 to 1,241 at 1728. Refund moved the outgoing receipt to x=178 and 213 respectively across 15 inert frames at each size. Both budgets returned to two unspent points. In the mixed-refusal rehearsal, checked the two order slips, opened Drive team with focus on Atlanta, escaped and inspected London directly in hand. The incoming print expanded from the card to 308 pixels wide at 1440 and 370 at 1728. Use card opened the order sheet. The document fit each viewport.

## From payment to briefing

Lab 9, seed 42, three seats. From Greenhouse selected Holding Cells, Moscow and Spend 1 action. At 1440×932 Moscow rose from y=748 at width 117 to y=494 at width 171. The face was readable above the plan. It returned through y=736 at width 124 before the scratch appeared at 650 ms. At 1728×1117 with reduced motion it stayed still at y=592 at width 205 until the scratch appeared. Inspect board and Return to passport left no extra cards.

Imported a backup from after the first scratch into a temporary Campaign. It opened directly on the result. Advanced and saved to the isolated replay library. At 1728×1117 stepped forward, back during the lift, then forward twice quickly. Back cleared the lift without a briefing. The double step showed Moscow once and went directly to the second stop after the card returned. At 1440×932 with reduced motion Step forward held the card at y=465 until 283 ms, then showed the first scratch. Inspected and returned to the same step.

## Interrupted readings and Inspect board

Two temporary Campaign windows started the Prologue. At 1728×1117 inspected the board while the 1440×932 player continued past the first dialogue. Across 44 frames the hidden cover stayed at zero opacity and no departing content appeared. Reversed roles and drew the next Legacy card. All 46 frames on the smaller screen stayed clear. Return to briefing revealed the new card with Show back, Read print and Continue.

In Story & Sound delayed card decoding on sealed 12-02. At 1440×932 Show card retained the 486 px transcript through the loading notice. Released decode and pressed Read print with the incoming card still edge-on. The same 486 px sheet reversed from a projected 285 px to its full width. At 1728×1117 delayed the second line, then switched to Read print during the turn. The card retained its full 583 px layout through a 42° rotation. One transcript remained. Rejoin during delayed decode cleared the old face and showed the new one at rest once ready.

## Deliveries and travel

In Box at 1440×932 pressed the Santiago Control Center and the Bug in order. Each recorded a single completion. Lifted the lid, unsealed 0004, tracked pursuit tokens through (152,216) and (35,440) to (34,443), then pressed the stickers. The checkpoints followed to the next row. The task recorded one completion. This checkout uses the keyboard and click path, without the lead's subsequent direct pull changes.

At 1728×1117 played a regional reward. The stamp compressed at 64% ink. The case arrived tilted, then opened. Inspect board and Return to reward left the lid open and the reward held. Continue moved the case back down before it left. At 1440×932 escaped during the passport poster, caught the shutter at a 21% inset and saw the dialog leave. With reduced motion Continue removed the open case immediately.

### Integrated interruptions

- In three separate windows opened the first shared reading. Two players chose Inspect board and a third pressed Continue. Across 186 frames at 1440 and 187 at 1728, the briefing stayed transparent, with zero outgoing copies over the map. Both returned at the next draw. After that draw, rapidly switched between the card and Read print four times. Turning sheets retained layout widths of 1,040 and 1,248 pixels while their projected widths changed. Neither window retained a departing sheet.
- In the built game, Greenhouse → Holding Cells with Moscow at 1440 took 36 sampled frames, growing from 117 to 180 pixels wide and back. The last card frame was at 751 ms, before the first scratch prompt at 794 ms. At 1728 with reduced motion, Moscow stayed put across 12 visible frames and cleared at 355 ms before the 397 ms prompt. No frame had both. Recheck focus and the disclosure of routes and log entries separately.
- On a staged crowded December board one city short of a regional reward, drove from Los Angeles to Atlanta and pressed Escape during the opening. At 1440 the case reached opacity 0.22, then eased down to zero. At 1728 it reached 0.23. Neither jumped open. Undo returned to the board with keyboard focus on Undo. No overflow at either size.

## Live crossing and interrupted payments

Included the lead's keyboard changes from `9cd97e9..5fde0fc` locally. At both sizes imported Computer into Table & Turns, used Enter on Door 2, Spend 1 action and Continue. Focus went to Continue, returned to Door 2 and stayed on the same button as the label changed to Gatehouse. At 750 ms the history still showed Entrance. The result appeared after the last security flip. For the already open Access Panel, moved the Open fixture's active operative to Courtyard, entered with Tokyo and paused on the moving portrait. No Choose, new log text, token choices or decision controls appeared before settlement. Both sizes retained focus on the room. After Leave them in place, focus went to Infiltrate.

At 1440×932 undid a commercial flight to Los Angeles during descent. The face moved from y=516 through 541, 587, 652, 702 and 734 to 757 without lifting again. At 1728×1117 used a Lab 9 fixture with one Action token, showed Moscow to enter Clinical Trial Room and spent the token while showing. Turn 1 gained one action. The card finished its return once.

## Receipt pages, card inspections and quiet booklets

In Table & Turns raised a synthetic January budget to 20 and staged three and five previous purchases. At 1728×1117 bought Alexandra Kensington's Buenos Aires Visa as a long fourth receipt. Only the new line flew in. Refunding moved only that line. With five shorter receipts bought Moscow as a sixth. Page buttons caused no purchase or refund motions. Refunding it returned the Moscow line while page one reappeared. In two isolated Campaign windows at 1440×932 and 1728×1117, the host bought the sixth line. The observer saw Moscow arrive, paged back, and saw the five existing rows settle in place when the host refunded from the other page.

At 1440×932 placed a Tracking Device, revisited the receipt and closed the book. It opened from x=721, passed through x=706 on return and restored focus to the same receipt. Placed one Visa for Dr. Hayes and another for Dr. Mercer. Both were on the same page and only the second flew out of its preview.

At both widths opened Los Angeles with Enter, escaped and opened Saigon 40 ms later. While Los Angeles shrank toward the hand the former inspection print was hidden inside its inert scrim. Saigon lifted from the other player's stack and was the only remaining inspection at rest. In temporary Campaign replays, sought to a waiting scratch and stepped back to a completed mark. No passport descendants were animating after seek. The replay controls retained their own hover feedback.

## Integrated results after the August report

At 1440×932 and 1728×1117 staged a two-person January budget with five previous surveillance purchases. Buying London moved just the sixth line into the ledger. None of the previous five flew out. Refunding London returned just that line, restoring five visible entries. In live one-screen Table used Enter on Atlanta, Escape, then Toronto after a 40 ms delay. The retiring Atlanta print passed through 14 widths at both sizes. Toronto passed through 17 and 18 widths, respectively. Only the new inspection remained.

On a separate copy of the actual August Office move, chose Secret Annex, Leningrad and Spend 1 action. At both sizes the other route’s cost and the Annex history first appeared at rest after both tokens turned, at 832 and 826 ms in these samples. The room kept keyboard focus. In the PEARL Holding Cells example, 39 and 40 sampled frames showed the Moscow lift with no scratch overlay. There the new scratch control was usable but had no keyboard focus on entry.

## Interrupted playback and private controls after review

Checked the following in the built app at both 1440×932 and 1728×1117 with the same local integration dependencies.

- In Story & Sound, used Rejoin on Legacy 00-02 and Show back. The card rotated through a partial turn before settling on the reverse. Rejoined Box 0004 and used Previous and Return to shared page. Both turned the sheet. From sheet three activated Previous twice before another animation frame. Before the fix sheets three and one were visible together. Afterward only three was visible at 56 ms, turning through 59° or 65°. Sheet two was gone and sheet one remained edge-on.
- Reopened the draw immediately before Legacy 00-05 in a synthetic Prologue. Delayed image decoding. The stationary deck had been partly covered by Cooper and his dialogue. The moving deck now settled at x=200 or x=240 inside the print area and the entire dialogue remained legible. Releasing the decode turned the back through 43° or 48° at 55 ms while the print was edge-on. Forced decode failure and pressed Enter on Retry card. Focus reached Flip drawn card, with one live face and no retired copy. Advanced during the delayed draw and released the obsolete image. No deck or face came back.
- In Lab 9, entered Clinical Trial Room with Moscow, then spent the Action token during the lift. Observed one call each to card-flip, pawn-place and action-token-clink in that order, with 625 or 672 ms between the first two. This measures sound dispatch.
- Entered Access Panel and pressed Escape during the crossing. At 35 ms the departing blueprint was inert and had moved 43 or 58 px left. The log already named Access Panel. Open blueprint brought the sheet back through a partial slide. At 1440×932 reduced motion omitted both movements. On the local keyboard dependency Escape from inside the sheet left focus on the body. The lead owns focus across map and site changes.
- In Travel Rewards used the page's Reduced motion control with system reduction off. Played a regional reward, inspected the board, returned and continued. The returned dialog had full opacity, no translation and no running animation at 19 ms.

All six repository checks passed with 180 logic tests. The observations cover the named synthetic interactions. The independent read-only review covered the motion branch through `35e5332`. Full campaign progression and verification of the combined build remain with the lead.

## Combined playback with keyboard return

Integrated after `de338d1`, including the changes from `a81b37d`. Both 1440×932 and 1728×1117 ran the built app. Used staged copies, local media and sampled animation frames.

- In Story & Sound, turn Box 0004 to page three and Rejoin. Previous twice before the next paint once skipped the entire turn when the inputs landed on adjacent microtasks. The shared layout now retains the first measurement through the last DOM update. During the repeated check at about 78 ms the old leaf was 251 or 303 px across, the new one edge-on. By 211 ms only the new face was visible. It landed on page one at 486 or 583 px. Also checked longer intervals between the two requests and the return to the shared sheet.
- In a Prologue import before 00-05, held the scan decode open. The inert deck moved fully into the print column at x 200–488 or 240–586. The dialogue began at x 688 or 826. The portrait moved from x 965 to 688 or 1119 to 826. The dialogue rose to its resting position. On release, the waiting copy left and the correct print remained. Continue sent the portrait away to the right while the text lifted out, with no residual actors.
- In a copy of the August headquarters entry, Escape from the room order returned to the room, then Escape returned to Blueprint. At about 60 ms the departing sheet had moved left by 51 or 57 px with half its opacity. Opening it again and leaving the site by the Entrance returned to Drive or ferry. Document size matched the viewport.

The [inventory](../design/motion.md) is a source tally. The checks above sample particular sequences and timing, including two synthetic rapid page requests and an intentionally delayed decode. They do not certify every combination of input and network delay.

## Shared restoration and a private turn together

At both sizes after `6911315`, opened Box 0004 in Story, reached sheet three, used Rejoin, then pressed Previous twice with a microtask gap. The outgoing sheet narrowed from 486 to 10 px or from 583 to 13 px. The incoming sheet stayed edge-on until the outgoing sheet left. Rejoining instead of pressing Previous the second time kept sheet three at its full width with no outgoing copy.

In built Table, used an August position with the blueprint closed. In one browser evaluation activated Blueprint and immediately reloaded the same position through the debug session. Every measured frame had the sheet at rest, at x 12 or 14. Reversing the order and opening the blueprint in the first microtask after restore moved the sheet in from x 94 or 113. Both runs ended on Return to map. The evaluation put both inputs around one DOM update.

## Speaker continuity and the last press

After `45f88b8`, used the built app at 1440×932 and 1728×1117. All starts below are controlled. For the live checks used two seats, seed 42, Begin January and simulated prior months. Use the acceptance branch for the December reading. Reading indices are zero-based in the opening command.

- In Story and One screen, held decoding of the incoming portrait only, from the first face of sealed 12-02 (index 8) to its second face. At 730 ms the previous build showed the words and a loading message on an otherwise empty stage. The revised build kept a dimmed, inert, accessibility-hidden Morris behind the notice. The new name, words and voice controls belonged to Sabik. Releasing decode let Morris withdraw to the right while Sabik entered from the left. In the held Story runs the lowest sum of the two portrait wrapper opacities went from 13–15% to 79% at each size. That number describes overlap timing, not the brightness of the image. Reduced motion settled directly. On a simulated portrait failure a failed Retry retained keyboard focus. The next successful Enter moved it to the recovered portrait.
- October, 10-05 to D199 (indices 9 and 10). In Table held the new expression through the layout change, then released it. Both pictures shared a position, x 688 or 826. At 90 ms the new pose had 74% opacity and the previous one 29% on the smaller screen. With an ordinary load in One screen the pose change travelled with the layout as the assessment left. Both runs kept the summed opacity at or above 100%. Skipping during the delay and then releasing the old decode left no picture over the next draw.
- November, Operations 76 at index 3. In Table and One screen sent two mouse presses at the same Continue coordinates, a requested 62 ms apart. Before the change the second click reached Open full action log and covered the new choice. With the guard the log stayed closed, focus moved to Choose, and a later deliberate click opened the log. Escape returned to its control. No document overflow. Keyboard activation and clicks away from the preceding press use their usual timing.
- Repeated November with three connected profiles while a guest also pressed Continue. A first 250 ms guard missed the repeat after a 266 ms press interval. The campaign now absorbs a repeat within 8 px for up to 500 ms when the previous button is gone. A subsequent story button keeps the existing 200 ms interval. In the rechecks the second clicks at 256 and 288 ms left all three seats on Choose. The log still opened on demand.

## Replacing a scene and paying for a hatchway

After `a7ed3e0` I repeated the overlap check with two different layouts in the built Table at 1440×932 and 1728×1117. From October 10-05 load a copy of an August Intensify position and open Blueprint in the first microtask. Previously the October leaf, sheet, portrait and dialogue all crossed the new scene. After the fix the only entrance was the requested blueprint, from x 94 to 12 or 113 to 14. Opening first and then restoring in the same task gave the settled position immediately. A fresh local open on the restored view still traveled normally.

At PEARL Gatehouse, choose Door 7, Havana and East Berlin and spend the action. Previously 25 sampled frames per screen showed a payment card in the hand as well as on the way to discard. Now both cards leave the hand together, with the second waiting for the first at its origin. Neither appeared twice in any sampled frame. A separate HQ Office crossing still lifted three cards, with the Action token badge and its accessible description changing together from zero to one after the move. There was no document scroll.

## Press, placement and payment across clients

Integrated after `3aa34c0`. Used the built app at 1440×932 and 1728×1117 with no document overflow. These were staged sessions or copies of recorded turns. They left the original campaign untouched.

- In Story & Sound, moved from 04-03 to 05-01 and held the incoming portrait decode. Coop kept his saffron light (`#f7b345`) in standby and through departure while Morris's red accent (`#d93a22`) came in.
- Held Continue on Operations 76 while a second player advanced past the reading. Before the fix a second press in the same place opened the action log because the button had disappeared before click. After the fix the three seats stayed at Choose. A separate deliberate click still opened the log.
- Opened the [Prologue replay](replay-navigation-check.md) at frame 0 of 84. Next turn went to 25, Down to 35, Up to 25 and Previous turn to 0. Inspect board and Escape preserved Forecast at 27. Close replay was the only exit.
- Took Grant in the January Solo sample and typed Jules, with one typewriter hit per letter. In a separate three-person room, Nina fitted Aviator on the spare and Martin tried to sign. Held Martin's outgoing WebRTC message while Clare removed the jacket. Releasing the original message left the refusal and **Fitted by Clare** together. The next Enter on Sign alias issued the current photo and returned to review. See the [signing rehearsal](signature-check.md).
- Used the [six receipt sequence](receipt-check.md) with starting surveillance three. The recording and restoration both passed. Returning the first London purchase left the final London key in place. The first slip moved from x=1036 through 530 to 134 and from x=1243 through 636 to 161. The four Visa portraits used their alias names.
- Paid for the Office with Calcutta, Jakarta and Warsaw. The three faces lifted in one group. The match sounded once about 650 ms after the flip. Repeated with Return to map during the lift and immediately spent the acquired token. The match still sounded once. The two clinks corresponded to gain and spend. Undo then produced one `ui-undo` and a further clink as the token came back. Intensify in Table & Turns produced a single shuffle. Observed calls alongside running Web Audio, without a physical speaker check. See the [sound map](foley-check.md).

## From the sealed packet to the old deck

Built the integrated [lid](lid-check.md) and followed the [November handoff](stage-continuity-check.md) from D242 in Table & Turns and a local campaign import. At 1440×932, the lid went from x=382 to 741. At 1728×1117 it went from 459 to 889. On Put away, the earlier build kept the 16-card packet stationary for just over a second and then lost the whole tray in one frame. The packet now lifts from x=756 through 904 to 997 or from x=907 through 1084 to 1196. The count slides clear and the settled tray withdraws as the insert comes in.

On Continue, the old insert and the unread deck both had full opacity at 31 ms before the correction. After the change the incoming stack had zero opacity at that point on both screens. At 131 ms on the larger screen the insert was down to 6% and the stack was up to 23%. At 215 ms the insert was gone and the stack was at 71%. The focused button identified the unread deck. Enter armed the gesture, Escape cancelled, and two more Enters completed the tear and focused Draw card. With reduced motion in Table & Turns, the packet settled straight into its new position and the tear arrived with no overlapping page. Neither document scrolled.

On a copy of the first August result, started at D212. Enter focused Tear Disrupt the Fourth Trial. Cancelled the armed tear with Escape, then tore it and drew 68. Continue then focused Tear Bug Control Center. Two Enters and a draw reached 69, then the debrief completion sheet. The active seat needed no Tab to reach the next object.

## Interrupt a payment

After `5d47d54` I used a copy of the second August attempt at turn 8 in Table & Turns and One screen. Morgan assembled a Soviet team in Prague with Havana, Cairo, Peking and Warsaw. I followed the moving face, the waiting cards and the top of the discard on animation frames. The original interruption put Havana back in flight before Cairo, dropping Cairo out of view for about 300 ms. The correction uses the visible pile and the current moving face when reversing a transfer.

On the built One screen page, Undo during the second card kept Cairo in continuous view. Its left edge traveled from 405 to 691 and back to 405 at 1440×932, and from 486 to 830 and back to 486 at 1728×1117. Havana stayed on the discard until Cairo returned, then lifted to reveal A Holdover from the War. All four cards were in the hand again. Focus stayed on Undo. The document fit both windows.

In Table & Turns I also interrupted Havana at the larger size, Peking at the smaller size and Warsaw at the larger size. Only the moving face and cards already paid made a return flight. Letting the full payment land at 1440, then undoing, lifted Warsaw, Peking, Cairo and Havana in that order. This check covers the return order. Retained hand spacing through the outgoing payment is a separate check.

## A later action during a committed crossing

At both sizes I used a copy of the August attempt-one turn-8 HQ Entrance in the built Table & Turns and One screen. Revealed the three matching cities for Office. During the lift, activated Return to map, Use action token, Use free action, Undo in quick succession through the actual controls (including one activation per animation frame). On the earlier build, Undo at 144 ms cut off the committed crossing. With separate cancellation of queued actions, the match, token flip and single token gain still played after the lift. In One screen the player undid the spend at 159 and 200 ms. The three calls landed together around 631–642 ms, with the token still available. These are observed sound dispatches, not a listening test.

Separately used the Sabik’s HQ Approach fixture for Security at wall hq-2, seed 42, setting the active cover to the last mark. Revealed New York, scratched the flame, then continued. On the earlier build the destination had already cleared and the pawn tap played. Now the entry supplies the destination for the one match and token flip. Both flows worked at both sizes. The scratch remained hidden until the press.

In the November offer I held the mouse on Continue in two seats while the third dismissed Operations 76. Releasing and clicking again at the same point left Choose visible at both sizes. After the guard expired, right-clicking elsewhere then deliberately clicking at that point opened the log. Previously the auxiliary release re-armed the guard.

### Quarantine and the May follow-up

After `a72e80c`, run the built app at 1440×932 and 1728×1117. Open Box & Dossiers, choose **Quarantine Cairo**, then use full view. This example prints Cairo at intensity 1. Press Enter twice, then **Next · Peel sticker**. A short pull (11 pixels) left the sticker on the city. Escape midway through a longer pull brought it back. Dragging clear or pressing Enter moved it to its backing, leaving the city clear. Each half registered once. **Following Up** exposed the printed reverse of 05-06 for the tear.

For a live reproduction, start a three-person campaign with seed 42 and use the default `advanceThroughMonth` choices through the first loss in the month. Stop at the retry's first action. Place two matching teams in the indicated city and clear restrictions. Acquire from Washington. The five separate backups and four May variants verified in the recording CLI. Reconstructing and resuming each of their 133 presentation positions gave the same stop, with clean frame invariants.

| Retry | City | Reading |
| --- | --- | --- |
| February | Cairo | 175 |
| April | Lima | 170 |
| June | Istanbul | 132 |
| August | Shanghai | 233 |
| September | Atlanta | 124 |

- In the three-client February rehearsal a guest continued the reading, another guest tore the card, the first guest left and rejoined at the sticker, and the host peeled it. All three showed completion. The acting player returned to **End actions** and both other players to the turn label.
- Played Istanbul through both steps at both sizes, including the wider screen with reduced motion. On copies of the earned August retry before Acquire, the Shanghai card showed starting intensity 2. The original campaign was untouched. Initially the map simply appeared under the tear. With the correction, the 1440 map grew from 594 to 666 pixels as opacity rose from 0 through 22%, 54%, 82% and 98%. The 1728 map grew from 712 to 799 pixels. The sticker stayed attached until the gesture, traveled to its paper, then left with the map. Checked both keyboard and drag, the return to End actions and zero document scroll.
- Before starting May, set the filed method to animal contact, airborne, saliva or waterborne. Each reconstruction went from 05-06 to its own debrief (121, 154, 135 or 213), through the tear, then to the 05-07 draw. Played the airborne sequence at both sizes. An incomplete drag held the card for another try. Enter twice and a full pull each reached the draw.
- Presentation v9 and table protocol 11 carry the separate steps. A v8 Shanghai reading and three v8 May positions including 05-07 kept their original stops in both saved games and capped replays. Rejoining after a tear cannot put the named card back in the deck. The root logic check also exercises a card still in Game End and a second city that must stay exposed.
- With lid decode held back on 0005 in both production windows, Enter during the first 150 ms previously advanced to the unopened parcel. It now leaves the lid disabled while invisible. At 400 ms the paper fallback received focus. Finishing the decode kept focus on the lid. Space opened the tray.

These are controlled checks of the revised handling. The earned August playthrough used the previous sequence. The alternate transmission outcomes and the April and September retries were checked through recorded state, without playing all their screens.

### Reversing an exchange and consecutive payments

Built Table & Turns and One screen, both laptop sizes, ordinary motion. Each trial used an isolated January play save for two people with seed 42. Three separate recordings including the Office below verified all nine commands with the CLI.

- Give the active operative Shop Owner in Washington and put Khartoum below Leopoldville on the discard pile. Exchange Johannesburg and Toronto for Khartoum. In Table & Turns, interrupt the first payment, second payment, pickup and completed exchange in separate runs. Previously Undo could fly Khartoum back when it never left, or put it over the payments. Frame samples now showed only Johannesburg on the first reversal, then Johannesburg → Toronto → Johannesburg on the second. During pickup, Khartoum returned from midair and the next flight was Toronto with Johannesburg visible beneath it. Then Johannesburg lifted to expose Leopoldville. A settled exchange lifted the payments in reverse order and returned Khartoum below Leopoldville. Repeated the pickup interruption in One screen.
- Put a temporary safehouse in Tokyo, give the active operative Tokyo and five Neutral cards, leave Algiers on top of the discard. Fly commercially from Washington and assemble there. Activate Undo and press it again while São Paulo is returning. In both routes the rest left the discard in order, Calcutta → Bogotá → Leopoldville → Khartoum → Tokyo. The last card exposed Algiers. Previously Tokyo lifted below Calcutta, with the four intermediate cards skipped. One screen with reduced motion settled on Algiers and the complete hands, without a frame of travel.
- From an isolated August copy, enter the Office with Calcutta, Jakarta and Warsaw. Spend the Action token and undo the spend. In Replays step forward three times in rapid succession. At steps one, two and three all three faces were still up. They returned about 0.50 seconds after the initial flip under catch-up. Observed one dispatch each for the match, token flip and gain, in order. Speaker output remains unverified for this run. No vertical or horizontal document overflow. These checks do not establish remote timing or spacing of waiting payments beside retained cards.

### One slot between two Undo commands

B05–07, C04, D06, E04, E06, M08, V04. Integrated the [retained hand spacing](hand-continuity-check.md) through `2a4e066f`, then checked the built app in Table & Turns and One screen at 1440×932 and 1728×1117. Four controlled recordings replayed all 13 commands with the coverage CLI.

- Repeat the Shop Owner exchange above, pay Khartoum for a commercial flight, let it settle, then press Undo twice before Khartoum lands. At `2a4e066f` the second reversal removed the temporary destination. The card jumped left from 731 to 488 pixels at the smaller size and from 878 to 593 at the larger, disappeared, then returned over a second later. With the two transfers linked, its left edge stayed at 731 or 877 through the pawn return and Toronto and Johannesburg flights. One face left that position for the discard. Under reduced motion both windows settled in Washington with Leopoldville on top, without an intervening card flight.
- Repeated the Tokyo flight and assembly reversal at both sizes in both modes. São Paulo, Calcutta, Bogotá, Leopoldville, Khartoum and Tokyo lifted in order, leaving Algiers. No document scroll.
- Used a private copy just before the August retry assembly. In both modes the left edge of Mild Paralysis stayed at 935 or 1122 while Havana, Cairo, Peking and Warsaw left. After the fourth flight it settled at 731 or 877. In One screen, Undo during Cairo returned Cairo and then Havana. The retained card kept its original position.
- Opened the three-command Office recording in Replays and stepped rapidly through the crossing, token use and Undo. All three lifted cards stayed visible across all three steps. Dispatch recorded one card flip, one match, one token flip and one token gain at each size. Speaker output remains unverified for this run.

These are local input timings. Multiplayer handovers and longer command chains were outside this integrated pass.

## From the last instruction to the report

B05–07, D05–06, E10–11, H06, M01, M12, V04. Built after `cf9de0fc`, at 1440×932 and 1728×1117. These are controlled starts except for two replay inspections.

- Use four players and seed 42, without moving anyone through January turn 6. End actions, resolve the pair and the Riyadh draw that exhausts Incidents in Moscow. Begin debrief, then advance 131 and 195. Previously the tally still showed Escalation when the recorded Player discard already held Karachi. In Table the first sampled Karachi face was 84 px wide at the objective, 218 px near the middle and 69 px by the discard at 1440. At 1728 the corresponding widths were 84, 218 and 83. The reading closes before the card turns. The grading sheet appears after landing, with focus on Continue. In One screen, advance again to see the report withdraw as the Legacy deck enters. At ~145 ms the report was at 2% opacity, then it left. A restore at the tally did not repeat the travel.
- The six threats stayed in Game End through the tally. After 01-10 they moved one at a time, Prague through Cairo, over about two seconds. The Review the budget control took focus. Reimport at that prompt and inspect the board. Game End is clear, Cairo tops the Threat discard and Karachi tops Player discard.
- Open a three-player seed 42 January timeout at 195 in a local room. A guest advanced. The host and the other two clients saw the same Karachi reveal. The reduced-motion guest reached Continue first and advanced during the longer flight. The others landed the same card before showing the current draw. All three had focus on Draw card. In the four-player replay, step from position 2 to 3 and back. Escalation returned on seek, including a seek during travel. Reduced motion held the face briefly without a trip. Focus stayed on the replay controls.
- At each December branch's final reading use three players, seed 42 and a staged timeout. Put the first available Infection and one city in Game End. The annual calculation is still part of the Legacy check. After the last reading in the built Table, Cairo or Manila reached the Threat discard then the Lagos Infection returned to reserve. The final screen arrived at about 1.4 s with Table menu focused. No document scroll in these exercises.
- The four single-command recordings passed the coverage CLI. Reconstructed both sides of the target reading in 11 staged endings. 195, 161, 193, 136, 111, 125 and 218 moved their cards, 149, 134 and 117 (both endings) did not. Also read the earned Prologue and first August recordings without changing either. 166 left its card hidden. At 215 the already identified card left its objective for discard before the Control Center press. This checks those recordings' projected states, not their original visual timing.

The new logic check exercises restored January and February saves on either side of the discard instruction. The measurements above cover this transition and the final report. The rest of the year still needs earned play and review.

## Trial returns and replay after a burn

Use a three-person seed 42 June retry with both of Green’s issued pages burned in [the same loss](shared-burn-check.md#debrief-192). In a new one-command recording of Begin debrief, end playback, step back to the destroyed objectives (44/46), then step forward twice with a 142 ms gap. Originally the second step erased the Game End cards and started the budget by 230 ms. The full log included moves that were already presented during earlier scratches. A log length comparison mistook these for a missed transition. Now board continuity follows the same prior revision as the session.

- In the built Table and production Replay at 1440×932 and 1728×1117 the Game End stack was still moving at 650 ms. The budget began near 810 ms after landing. Reduced motion showed the face at rest and reached the budget by 431 ms. Home during the flight cleared both by 383 ms. A banner that peaked at 68% opacity on the larger laptop now reached 100% at both sizes.
- Four trial City cards had also been appearing from the reserve behind the open budget. Return to the last sticker in Table. Press Enter on Madrid. The stack lifted from the first objective, with the first sampled top at 12/15 px, showed its count and reached Player discard before the next reading. Restoring the subsequent debrief retained the order. One new logic regression covers custody on either side.
- In a private three-person room the guest pressed the Madrid sticker. At 1.53 s all three clients had a fully opaque banner, by 2.68 s all three focused Continue. Reloading the host preserved the reading, with no further flight sampled on the guest. Each board showed Madrid atop Player discard and its new Infection atop Game End. No document scroll.
- With one staged outbreak at April and both December endings, the first public contamination and the cue coincided at tally (index 14 for Atlanta and 3 for Havana on both branches). Verified the projection and cue in memory, then read the built April and December CIA reports at both sizes. The Sabik report in this pass was logic-only. No acoustic claim.

### From the objective to a hand

December 13 · B02, B05–07, D05–06, E05, H04, M00–09, M11–12 and V04. Integrated on top of `02d2db3d`. The earlier discard check exercises failures. A success sends the card to the acquiring agent. No new input or cue. The reserved hand slot is the destination. Use the measured objective as the source, turn a concealed card and carry an already public card face up. Start the next instruction only after it lands.

- To reproduce with a fresh table, use `january-play`, three people, seed 42. Move the first team matching the hidden City card’s affiliation to that city, then take Acquire targets and spend the action. During Debrief 210 the target is still hidden. On Continue the Karachi card starts at (1306, 129) or (1567, 155), back showing, opens at (734, 419) or (881, 503), and settles at (849, 840) or (1019, 1006) in the existing hand. Both Operations cards followed. Keyboard focus reached report 60. I used Table & Turns at 1440×932, then One screen at both that size and 1728×1117.
- In `april-play` use the same setup, setting the target known and filling the active hand to seven with City cards from the Player deck. In One screen at both sizes Paris stayed face up from the objective into slot eight. The final sampled centers were (994, 862) and (1193, 1033). Open Pocket 44, put the contents away and continue. Enter pressed the Control Center and then the Bug. Focus reached List discards at 8/7. Also checked the blind version in Table & Turns at 1728. The pocket waited for the turn and landing.
- September used a private copy of the real attempt, immediately before recorded command 116. On the old build, choosing Atlanta at the last Loading Dock left six cards in hand at Debrief 105. The last trial card then appeared in the Player discard packet after 230. I re-ran Choose, Take Atlanta and Confirm in Table & Turns and One screen at both sizes. From (1306, 41) or (1567, 50) it stayed face up and landed at (987, 852) or (1185, 1021) before Debrief 105. The next Continue credited the visit. Atlanta stayed in hand through 230 and the Pause draw with no second journey. The first visit still waits for Door 43 before applying the Chronic Infection sticker.
- Imported a recording of the same confirmed choice. At 1440 ordinary motion and 1728 with reduced motion, two quick Step forward presses respected the hand transfer. The next step kept Atlanta in hand. Start removed it from the hand, End restored it. Both viewports retained their exact document sizes. Saved copies of commands 80, 112 and 116 kept the first two credits until the next visit. The final visit showed two stickers on Debrief 105 and three on 230, with the trial marked complete.
- Separately, staged the required team for the 13 unknown objectives across Prologue to December, including both final branches. Used the first playable August frame from a private copy and milestones elsewhere. Forced both known and hidden starts and both the initial and seven-card hand for each. These include artificial known states. All 52 acquisitions passed 248 checks of stored presentation positions and endpoints for correct custody, visibility and world invariants. Replayed the 13 archived recordings through October's first result in memory, 2,536 commands, 3,199 frames including 650 presentation positions, no invariant failures. No earned save changed. These are separate from full campaign playback through the UI or a network audit.

### Decisions after an award

December 13, after `e224dce5`. B02, B05–08, E05, G04, H04, V04. Use the successful acquisition above with a seven-card hand and a matching team, three seats and seed 42. Take the last line of Debrief 160. Before the change, clicking Continue in both built Table sizes put focus on Turn 1, displayed “Waiting for Agent 1” to Agent 1, then left focus on Turn 1 even after List discards appeared.

- The briefing now keeps the return destination until the target lands. Table and One screen both focused List discards. The Prologue and March samples at both sizes reached it at about 1.1–1.2 seconds from activation. November CIA reached the same button. Both December branches reached it at about 410 ms with reduced motion. When I used Tab to move to Washington during the flight in One screen, both laptops stayed on the map after landing.
- In a three-person Prologue room a player at 1440 continued for the active host at 1728. The host reached List discards and Enter focused Discard Saigon. The other two seats waited for Clare. On a separate February trial draw the departing title had changed from 36 to 20 px or from 43.2 to 24 px, and lost centering. The heading now carries its own style. In Table and across two connected seats and a spectator it retained 36 or 43.2 px and centered alignment through withdrawal.
- September. On three copies of Loading Dock visits, compare the first changed passport total at each position with the scheduled press. Visit one applies after 43, visit two after 105, visit three after 105 as 230 opens. Previously the third cue waited through two more Legacy readings. Observed one decoded card-fan take on each tabletop at the end of 105, including three connected seats and both Table sizes. No repeat on the next draw. This is a check of Web Audio starts, not audible quality.

No new inputs or paths. The issued card still travels from objective to its measured slot. The trial title leaves with its sheets and the press uses the existing sticker binding. All measured documents fit. Staged copies only.

## Give the result its own time

On `ff4c9520` I used a private copy of the first October recording. At position 268 I selected Play at 1×. In both laptop sizes a DOM trace saw 269 with a moving card around 1.55 s, then 270 at 3.07 s. No Begin debrief control had mounted. A paused jump to 269 showed it immediately. The report had been waiting for an Incident to finish when the timer expired.

Rechecked the built Replays transport after tying its timer to the same wait as the table. At 1× with ordinary motion the first card lifted at 1.54 s. A second appeared at 3.21 s. Mission Ended arrived at 5.54 s, showed five Incidents and two outbreaks and stayed through 10.82 s. Debrief 217 followed. At 4× and 8× the report remained on screen for about 1.41 s and 0.69 s. With reduced motion at all three speeds the same order held, with 5.25 s, 1.35 s and 0.70 s for the report. Both 1440×932 and 1728×1117 had zero document overflow. Pressing Pause during the first flight, then End, went straight to the retry lobby at 287. No leftover card or report followed it.

On the second October recording I used a copy just before the ninth setup Threat. In Table I clicked the Threat deck itself, then Shuffle and deal. On `ff4c9520` the pile kept focus at 39 cards after the deal, while Kit had 9/7. In the corrected built Table at both sizes, funding took focus first, then List discards after Relapse. Enter opened the list with Discard Riyadh focused. Repeated in One screen with reduced motion at both sizes. In January's 1440×932 Table check the same route reached Begin turn with a normal three-card hand. A live, enabled mandatory choice takes precedence over a still-connected pile. User-directed focus elsewhere still wins.
