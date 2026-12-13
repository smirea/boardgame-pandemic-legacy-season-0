# When a room moves to another tab

D04, D06, V04 · Built from the working tree on `9f5ae8c5`. Used Chrome, the local Bun signaling server and disposable profiles. No campaign data from a player.

## Open and close a table

Exported the four-seat Prologue turn from Table & Turns and imported it in the isolated Campaign workbench. Opened Field files, selected Field manual, dismissed it and opened the table menu. Escape returned focus to the menu trigger. Confirmed End actions and used Save and leave. The workbench had zero canvases after exit.

Opened that one-step recording at 1440×932 with normal motion and 1728×1117 with reduced motion. End and Home kept one board with 15 canvases. At the larger size the counter went from 0/1 to 1/1 and back. Space played to 1/1. Close replay returned focus to Replays with no canvases left.

## Replace the guest

Hosted the imported turn in a password-protected room. For the second fixture, marked six threats known with the engine's `peekThreatTop` before import. The observer could not inspect them. Requested Agent 1 and approved the request on the host. The guest could now open Threat deck and inspect all six.

At both sizes, repeated the same-profile join with Field manual selected and separately with Known threats open. Disabled Chrome automation's focus emulation to observe a hidden document. In the first DOM mutation callback that saw the replacement alert, the old tab was hidden, focus was on Try this room again and the combined count of live tables, canvases, Scrims and open popovers was zero. Rechecked after more than 3.6 seconds and brought the tab forward with focus emulation restored. Only the warning and two buttons remained, with no document overflow. Repeated with the table menu open at the smaller size. In sampled replacements the window keydown listener count dropped from 17 to 3. Rejoining restored 17.

Escape left the alert in place. Tab reached Return home. Shift+Tab and Enter opened the join form with the same room code. Re-entering the password moved the room back. Return home also worked by pointer and keyboard. The new tab had one live board. Leave room and the host's Save and leave returned to the poster.

## Lose the host temporarily

Reloaded the host with Known threats open at 1440×932 and Field manual selected at 1728×1117. The guest showed the retry notice, kept the same live DOM node and focused inspection, then cleared the notice on reconnect. No second board appeared.

The table and menu still use their normal inspection transitions while mounted. A permanent switch removes their shared root immediately, without waiting for a global Scrim fade or a foreground frame. Replay uses the same teardown on a jump. This exercise covered loopback tab replacement and a temporary host loss. It did not simulate a protocol mismatch or measure GPU memory.

## Keyboard and replay follow-up

After review of `995a29f8`, repeated the isolated workbench first. Escape closed the active menu and focused its trigger. In a four-step Prologue recording, opened Field files before End, Home and Close replay at both sizes. Each jump removed the dialog immediately and left one board. Close replay left zero canvases and focused Replays.

At 1440×932 played through two draws followed by a Threat draw. Repeated with filled hands, seed 18, drawing Forecast and A Holdover from the War and discarding Bombay. After a jump back from Field files, Space restarted the recording. The board was busy at 2/4 and reached 4/4 before closing. At normal speed the second draw settled before the next frame. These timings do not establish how long autoplay would wait for a reveal longer than its interval.

In a private room at each size, opened the table menu, then duplicated the active host and separately the active guest into another tab with the same session. Both retired menus left zero canvases and zero dialogs. The host focused Download backup. Enter produced a JSON download at the smaller size. The guest focused Try this room again and recovered the code. For both roles and sizes, Escape reached a window bubble listener with its default action intact. The alert stayed in place. Tab and Enter returned the displaced host to the poster.

## Integrated replacement

With `595c4701` the lead imported a disposable January turn with six known Threats into a room with two players and an observer. At 1440×932 the active guest opened Decks, tabbed to Inspect 6 known threats and pressed Enter. At 1728×1117 with reduced motion the guest opened Table menu. A separate local browser joined with that guest’s identity. In both cases the first DOM observation with the replacement alert counted zero live tables, canvases, campaigns or Known threats spreads. Try this room again had focus. Escape kept the alert and focus, and Enter returned to Join a table. At 1728 the guest submitted the retained code, regained End actions and opened Decks with six known Threats again. The other browser displayed the replacement warning. No document overflow.

The two browsers shared only the disposable player identity. The hidden-tab check above used a separate tab in a single profile.

## Score and pen after replacement

D03, D04, D07, G04, B07 · Started at `ac8983df`. Exported a four-person Prologue turn from built Table & Turns. Used disposable Chrome contexts and password-protected rooms on the built Bun server over loopback. Chrome muted device output. Analyser nodes sampled the real mixer outputs before device mute. No listening or external relay check.

Before the fix, the old host's audio clock suspended while another tab took the room. Foregrounding the warning restarted the clock with a nonzero sample peak of 0.032. In the same browser profile, drew a second stroke on the new host and waited for its save. Return home in the old tab took the stored count from two to one. Reloading the new host wrote its in-memory copy back on page hide and restored both. Checking only after reload would have missed the overwrite.

Repeated the following in the fixed build at 1440×932 and at 1728×1117 with reduced motion.

- In Debug Campaign, imported the turn, hosted it, opened Table menu and pressed Escape. Focus returned to the trigger. Save and leave removed all canvases and silenced the mixer.
- In a live room, opened the guest menu and reloaded the host. The guest went through reconnecting and No host on the last check to connected. The same live element, menu focus, 17 window keydown listeners and nonzero score output survived.
- Replaced the guest and host separately with their menus open. Disabled focus emulation and minimized the old host before replacement. Both hosts and the larger guest reported hidden with suspended audio. After foregrounding, the running mixer outputs sampled zero. The smaller guest stayed visible and also went silent. Each alert had three window keydown listeners, zero canvases, no live table or dialog and no document overflow.
- Drew with D and a pointer drag on the replacement host. Waited past the one-second save delay. Escape kept focus on Download backup on the retired host and Try this room again on the retired guest. Tab and Enter on Return home reached the poster. The new stroke remained in storage before and after reloading the new host. One stroke rendered with its outline, 15 canvases and 17 window keydown listeners.

The alert now ends the sound session as it takes focus. The existing table and open menu still leave together immediately, with no travel or delayed outro. The pen stays on the new host's map. Neither a pending save timer nor closing the displaced session may write its old sketch. Temporary connection loss keeps the board and score in place. No new controls or motion bindings.

## Replacement during a pending save and a tear

Neon cleared the score and drawing changes at `8c569ef0` and identified two additional retirement paths. Staged February with seed 42, three seats and Debrief 175 at the destroyed Cairo Infection card. Extended the old host’s 1,050 ms settlement to 11 seconds. Held its first IndexedDB write completion callback, opened Table menu, pressed Save now and replaced the host in another tab. Released the completion after the warning.

Before correction, the old tab made two more object store puts after replacement. Download backup moved from presentation index 2 to 3 after the timer fired and Chrome reported “Session is closed”.

At 1440×932 and 1728×1117 with reduced motion, the corrected host stayed at two total puts. Both downloads kept index 2 across the extended deadline, with no page error. The replacement alone moved from the torn card to Quarantine · Cairo and retained it after Return home on the old tab and reload on the new one. Neither page overflowed. A terminal error cancels the pending advance. Replacement also stops queued campaign and replay work at each asynchronous boundary. Writes already submitted to storage can finish. This exercise held a campaign completion, not a replay archive.

## January with protocol 16

In the combined build at `11f17db4`, Clare hosted a January room with Martin and Nina at the two laptop sizes. Replacing a host and a guest on the same respective profiles took the old tabs from 15 canvases to zero. Focus landed on Download backup for the host and Try this room again for the guest. In the retired tabs, previously nonzero audio peaks (0.0169 host, 0.0354 guest) fell to zero. This measured the Web Audio signal with device output muted.

After a peer drew a new stroke in the live room the host’s local drawing record grew from 253 to 1,526 characters. Choosing Return home on the displaced host left the new value byte-for-byte intact.
