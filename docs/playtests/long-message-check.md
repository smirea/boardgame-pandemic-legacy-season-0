# Room chat at the limit

December 12 · B02, D02–04, D07, V04 · Two disposable Chrome profiles on the built UI and Bun relay over loopback. New two-seat Prologue. Swapped 1440×932 and 1728×1117 between host and guest. No document scroll.

At `4870525a`, 361 characters already showed the removal count. Closing showed Draft and reopening kept the text. Enter gave no new response. Clicking the disabled Unsent button left focus on the page. Escape followed immediately by Enter reopened the panel with focus still on the toggle.

## Built recheck

- Enter, clicking Send and pressing Enter on the focused button changed “Too long.” to “Not sent.” with the exact removal count. The field kept the draft and regained focus. Chrome exposed the status as the description of both the invalid field and Send. No refused line appeared in either transcript.
- Editing 362 down to 361 cleared the attempted-send status and kept the warning. At 360 the counter read 360/360. Both Enter and click delivered once to the other profile, cleared the field and kept focus. A trailing space after 360 still fit. Whitespace alone left Send disabled. Shift+Enter inserted a line break.
- Close and Escape returned focus to chat. An incoming line left both the unread dot and Draft visible. Reopening during the 170 ms exit restored focus and the current warning without replaying the refusal.
- During the shared reading and again on Turn 1 the host navigated away until the guest saw the missing host and lost chat access. After the host returned, the guest reopened the 361-character draft, removed one character and sent once. The host received it. A 401-character host draft stayed focused through the guest starting the turn and driving to Toronto.

## Motion handoff

Each refused submit restarts the existing `data-response` on the words “Not sent.” below the field. They settle from 0.16 rem above the line at 45% opacity to their resting position in 185 ms. Observed intermediate positions on both sizes. Reduced motion at 1728×1117 showed the same words immediately without translation. Editing or closing retires the response. No message moves into the log on refusal.

One new form input binding resets the response on edit. At this base the [inventory](../design/motion.md) goes from 405 to 406 bindings across the same 65 files, including 379 DOM bindings and 39 in Communication, symbols and audio.

## First keystroke after opening

Review caught a gap at `59e7929a` before the intro event. Reopening 45 ms into the exit still exposed the last refusal with focus on the toggle and dropped an immediate Backspace. TableTalk now focuses the draft and resets the attempt when it opens the panel, independently of animation. At both sizes an immediate letter after / reached the field. Reopening 48 ms into the exit exposed “Too long.” immediately. Backspace produced 360/360 on one client and an immediate Enter on the other produced a fresh refusal that stayed visible across the peer’s next message. Rechecked reduced motion during a shared advance.

The limit still counts trimmed JavaScript string length. The draft lives in the open client. This check covers local peers and the Chrome accessibility tree. It does not measure spoken output or delivery across an internet connection.
