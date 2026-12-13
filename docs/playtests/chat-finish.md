# Room chat at the completed table

December 13 · B02, B05–07, D04, M10, M12, V04. Built from `c35ddb03` with a private loopback relay. Used two disposable Chrome profiles in a new [player CLI](../../scripts/ui-playtest-cli.ts) run. The [interaction harness](../../scripts/interaction-harness.ts) supplied backup files, media emulation and frame measurements. All play used synthetic saves, seed 42, two seats. No earned saves or existing rooms.

## December reports

- Before the change, the empty sheet obscured the Operations heading. With a single unbroken 360-character message it also covered January and February at both laptop sizes. On the completed spread chat now opens over the left part of the score sheet. It temporarily covers some score labels. The total, Table menu, Seats when someone is away and all 23 attempt controls remain accessible. Selecting January changed the local record with chat still open. Closing restored the full score.
- On the base build, both Enter and Send showed “Not sent.” and the exact removal count in the app and CLI. The draft retained focus. The CLI command `click Close room chat` and a pointer at the × both closed the panel. Repeated as an observer and after the host approved a seat. I couldn't reproduce silent refusal or a failure of the named close. No change to submission, accessible labels, room authority or CLI.
- Rechecked 361 and 362, including the edited 360 sent once, Shift+Enter, slash, Escape and Enter to reopen. A reply while reading Older left the earlier page in place. The unread button showed the new line and focused the draft. Table menu put away the sheet without sending. Reloading the host left the peer with Draft on reconnection. The returning host could read new messages.

## Rehearsal and motion handoff

Use Continue → Import a backup → Host online with `toSave(createMilestoneScenario("finished-cia", { seed: 42, playerCount: 2 }))`. Checked both Campaign debug in full view and live play from the poster. For the two transitions start at `october-play` or `december-cia`, call `endGameNow` for Player deck exhausted, set the over stack and dispatch CONTINUE as p1. Save the presentation at the reading before the October tally or the final December warning. Both before and after worlds passed `violations`. Have the host claim the first seat, leave the other away and advance with the guest typing.

- October minimized the draft on the evaluation. Slash recovered it alongside Mission report. Send stayed at (306,217) and (368,260) through a reply. The warning at the end of December now minimizes chat on arrival at the completed spread. The host retained Table menu focus. The guest returned to Room chat with Draft. Reopening restored the text. No message, command or vote came from dismissal.
- The 170 ms fly exits 10 px upward from the old sheet position. Measured at 1728×1117 through the final warning, x stayed at 14.4 and width at 537.6 while y went from 165.6 to 155.6 and opacity from 1 to 0. Applying placement to the rail instead made the departing sheet jump to x=840 at full opacity. The sheet now owns its placement. Opening on the completed spread brings the compact sheet down 10 px to (700,138) at 1440×932 and (840,166) at 1728×1117. Escape followed immediately by Enter and typing kept the first new character. Reduced motion on the peer used the immediate treatment at both sizes. Neither document scrolled.
- No new input bindings, sound, animation cue or saved state. All six root checks passed with 225 tests and the existing build chunk warning. Local signaling only. No WAN or spoken screen reader check.

## Inspecting the board after completion

Neon found that Inspect board moved an open sheet from x=700 to x=12 in one frame. The completed review and its board now each put chat away on entry. Repeated with actual pointer clicks in a fresh CLI run, both full-view Campaign debug and the imported backup in Host online. At 1440 and 1728 the departing chat kept x=700 and 840 respectively throughout Inspect board. On Return to review it stayed at x=12 and 14.4. Width stayed fixed in every sampled exit. The board toggle kept focus. Slash brought each person's own draft back in both directions. With reduced motion at both sizes the sheet was gone by the first check at 60 ms and the drafts still reopened. No new binding.

## Keeping the annual tally legible

The integrated December run used private copies of the final Annual Review, with three replacement local seats. The first two clients opened chat and typed 22 characters. Before the width adjustment the sheet ended at x=460 against the first letter at 442.5 on the tally (1440×932), and x=552 against 531 on the larger laptop. It also obscured the start of the Debrief 238 heading. Reused the brief report width for the tally and the concluding readings.

On the built integrated table the right edge was x=348 and x=417.6. The full sheet and the field agents paragraph were readable. The third seat advanced from the score through the recording and the final card. Both typists kept their drafts and focus until the completed spread, when the chat trigger focused with the draft indication. Slash reopened both drafts. January was selectable while typing. Submitting 362 characters reported the exact excess and kept all 362 through Inspect board, Slash, Return to review and Slash. Named Close returned focus to the draft trigger. Checked normal and reduced motion with zero document scroll. At the completed spread the compact window still covers part of the right sheet until dismissed. It leaves all of Operations available.

## Closing readings after Door 14

December 13 · B02, B08, B09, D04, M13, V04 · Built Chrome on `fba3f7b1` and again with the chat changes. Two temporary profiles, password-protected loopback rooms, no earned data. Used the interaction harness to import synthetic backups from the poster and in Campaign debug with F8.

Use the two-seat seed 42 December milestones and the exhausted deck method above. For the interrupted version, before ending the game set funding to 10, put Door 14 back in its unopened state and remove 14 and 19 from the opened doors. Continue as p1, then choose Ignore at the briefcase. Save the presentation at the reading just before annual. Both worlds in each transition passed the engine's violation check. The direct path projected `over` and the briefcase path projected `postgame`. Both disclosed the score only after annual.

- Live rooms used CIA 240 (−690) at 1440 direct and 1728 after Door 14, sealed 240 (−680) at 1440 after Door 14 and sealed 238 (570) at 1728 direct. For 570, use ten successful first attempts through October. While viewing the first of two chat parts, a host reply left the page in place. The unread button opened the reply and focused the field. Close returned focus to Room chat.
- At baseline, a guest typing on 12-08 lost focus to the draft trigger on annual. Reopening there put the right edge at 348 px. Advancing to 240 after the briefcase pushed it to 460 px. The stored two-line message “first” and “second” rendered as a single 21 px line.
- With the change the visible 12-08 reading, annual and the disclosed score keep the same compact panel. The host advanced while the guest typed. Both versions held the edge at 348 px at 1440×932 and 417.6 px at 1728×1117 through the debrief, draw and deck warning. In Debug, inspecting the board during annual and returning kept the same draft open. One screen had no chat trigger and Slash opened nothing. Followed the reading, tally, debrief, draw, warning, completed calendar and inspection there at both sizes.
- Shift+Enter and Enter rendered two lines at 40 px and 49 px. A 362-character word kept focus and reported two excess characters. Deleting twice and clicking Send delivered a single wrapped word to the host. Escape and Enter restored the two-line draft. Keeping every line break initially left a legal 180-line message extending to y=3758 at 1440. The existing Older and Newer buttons now move between numbered parts of up to six explicit lines each, leaving space for long wrapped words and the sender portrait. Checked parts 30, 29 and 30 again with the sheet ending at y=419. The room still receives one message.

### Motion handoff

No new controls, bindings, cues or sounds. The field stays focused across remote reading changes. On completion, chat folds from its existing position into Draft. Normal-motion frame samples at 1440 kept the right edge at 348 until dismissal. Slash reopened at x=700 on the completed sheet. January remained selectable. Inspect board and Return to review each put chat away in place. Slash recovered the same draft on the board and on the calendar. At 1728 with reduced motion the completed chat reopened at x=840. No document scroll in either dimension. The completed chat still covers part of the score until dismissed.

All six root checks passed, including 227 tests. Local signaling only. No spoken screen reader check.

### Reading every part

Neon found that seeing just the last part cleared the entire message at `b3251947`. The page now reports measured parts to TableTalk. The badge, header and Latest count distinct messages. Unread goes to the newest unseen part and returns focus to the draft.

In Campaign debug at 1440, send the digits 1 through 7 on separate lines while the guest panel is closed. Slash showed 2/2 with only 7. Escape left one unread. After reopening, the unread button showed 1/2 with lines 1 through 6. Escape then left no unread notice.

In a private room, send “wait” followed by those seven lines. Opening showed 2/2 and two unread. The first jump reached 1/2 and the second reached “wait”. Reverse the order with “after” last. The header stayed at one unread through 2/2 and cleared after 1/2. The guest kept the same draft and field focus through both jumps. No extra motion, controls or persistence.

Repeated both orders in built Host online with a reduced-motion guest after Door 14 at 1440×932 and a normal-motion guest on the direct path at 1728×1117. Each draft stayed focused through annual, 240 and the deck warning, folded at completion and reopened intact. Zero document scroll. All six root checks passed again with 227 tests.

## Integrated check on the completed year

After `77198894`, imported a copy of the earned sealed 12-08 reading in a separate three-person room with replacement test names. At 1440×932 the guest sent two lines, then started a draft. At 1728×1117 the host saw the line break and closed chat. As the host advanced through the annual tally and 238, the guest’s text area retained focus and its right edge stayed at 348 px. A second guest drew the last card. Continuing to the 460 review folded chat into Draft. The first guest reopened it with the unsent text intact and Escape returned to Draft. Neither viewport scrolled.
