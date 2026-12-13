# Shared cover loss · December 13, 2026

F04, B09, D03. Built UI and local WebRTC signaling in a private worktree, two independent browser origins, 1440×932 and 1728×1117 with the seat sizes exchanged. No document scroll. All runs used synthetic two-seat milestones at seed 42. No campaign saves were used.

## Losing the button

On `28e280ee` I armed green Allied 10 in the guest window and reloaded the host. Chromium normally delivered blur during removal and the guest returned to intact foil. To isolate the missing-blur case, I intercepted just that blur in capture before it reached the focused button. The guest went from **Confirm scratch** to waiting and back to **Confirm scratch**. One Enter disclosed the flame to both seats.

CoverStrip now clears local input whenever the reveal callback goes away, even if the mark number and revealed length stay the same. It still takes the stroke for the outgoing animation before clearing the input. No new controls, bindings, cues or network messages.

- First used built Debug Passports Batch at 1728. Escape canceled the nick, two Space presses revealed nine and tabbing away disarmed ten. At 1440 in Table & Turns, resumed the pending June backup and used two Enter presses on ten.
- In the room, repeated the host reload with the removal blur intercepted at both sizes. The waiting guest recovered focus on **Scratch cover mark 10** with no stroke. The first Enter only armed it. The next confirmed. The same held for a click on Neutral 8 and Space on November Allied 7. A half stroke also disappeared across a reload. Forced loss of pointer capture during a drag left the mark untouched.
- On Neutral 8 the armed guest left. Agent 1 covered the away seat and armed the mark. Agent 2 rejoined as a spectator and requested the seat back. After approval only Agent 2 could act, starting with intact foil. A separate guest reload at the November flame restored the exposed mark at rest with Continue still required.

## Debrief 192

Started at the first relevant scratch of a failed June retry using the recorded Continue transition. Black used Allied. Green used Neutral in Bangkok. Each held four cards. Only the two held booklets appeared.

- Green Allied 10 and Neutral 8 both burned. On the second result the hand still showed 4/7 in Bangkok. Continuing moved the holder to Washington with 0/7. Both logs credited Dr. Bennett, the first burned alias.
- With a discard on Neutral 1 instead, reloaded the guest at the choice. Only Agent 2 had the list. Tabbed to Airlift and confirmed by keyboard. Both logs showed Airlift separately, then Buenos Aires, Jakarta and Los Angeles under Dr. Bennett. The recorded discard pile held each once.
- Burned both black pages at 10. Continuing to green Allied 6 returned black's hand once. Agent 2 chose Tracked for Asia on the inactive Dr. Bennett page, then burned Sasha Lind on Neutral 8. Both screens showed the correct sticker recipient and both holders in Washington with empty hands.

## Debrief 231

Started at November's offer with one Help box left. Agent 1 chose Decline, Agent 2 chose Accept, withdrew and agreed to Decline. Played through the reading and four pockets to the inquiry. All twelve pages appeared in Allied, Neutral, Soviet order within each booklet.

Black Allied 10 and green Neutral 8 burned before the deal. Both players retained their booklets. Black Neutral 2 gave Alex Novak Cipher Decoded in North America. Both players could arm the unassigned pink Allied 3. The guest revealed it and only the first seat could choose Dr. Mercer's liability. Cipher Decoded was gone. Chose Tracked in North America. The reserve discard on pink Neutral 2 took no cards. All three white pages were clear. Both seats reached the next Legacy draw without a forced return.

## Motion and replay

Measured the SVG mask and mark bounds in CSS pixels. On the 1440 guest, two passes across green Allied 10 widened the stroke from 33 after the first pass to 219 near the end of the reveal. The mark stayed at (753, 711), width 47. The 1728 observer's rotated foil and result shared a center near (931, 880). The observer saw no partial stroke. On green Neutral 8 the 1728 guest's keyboard nick widened from 16 to 196 at (785, 852), width 56. With the reduced-motion media query emulated through `matchMedia` the 1440 observer went straight to the printed result. Background preview frames sometimes paused, so these are geometry and sequence checks.

In the poster replay, End stopped at the first June burn on the recording capped at 32. Stepping 31 → 32 removed one foil layer in 519 ms, with Continue disabled. November 25 → 26 also animated one mark. Seeking 25 → 28 landed directly on Liability. Interrupting the reveal with a seek back to 25 left one covered strip and no flame. End stopped at 51 on the next draw.

Replayed all nine commands from the five room recordings through the engine, including the pre-fix reproduction. The disclosure timelines contained 33, 36, 37, 37 and 52 positions. Each affected June holder had one recorded return. November had none.
