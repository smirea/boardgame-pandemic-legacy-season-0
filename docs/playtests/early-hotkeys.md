# Keyboard ownership in the opening

B02, B04, T05 and M00–03. Built locally from d6df3366 and the shortcut fix. Used the interaction harness with disposable Chromium profiles and local signaling at 1440×932 and 1728×1117. Started in Campaign debug full view, then used One screen and separate host and guest browsers. No document scrolling. This checks shared controls in Prologue and a staged free action later in the year. It does not replay January through March.

## Before

- After driving to New York, opening Drive or ferry again and pressing Z returned the pawn to Washington and restored four actions.
- Imported the three-seat lab-kit-occupations-events scenario, seed 41, with zero actions. Clicked the heading of Use action token. Space skipped the confirmation and went to Draw first card.
- On Coop’s first line, selected teams and opened Room chat. Escape removed the explanation and left the textarea focused. Clicking the chat heading and pressing Space advanced both browsers. Clicking Local sound and pressing Space also advanced the reading.

## With the fix

- At both sizes, Space on the free sheet heading left the choice open. Escape focused Use action token in debug and One screen. Spending the token gave one action. Z in Drive or ferry left the sheet up. Escape returned to the row. Z then restored zero. With the unavailable Drive or ferry row focused, Space ended spent actions. Another Space drew Delhi and offered Draw second card.
- Hosted the same staged save, claimed Ana and approved a second browser for Bob. After clicking the chat heading, Space left zero actions and the free action available. With one action, Z in chat left both browsers showing one. After Escape, Z returned both to zero. Rechecked with the acting browser at each width. The question mark key opened and closed Keyboard shortcuts and returned to the token row.
- In a fresh shared Prologue the host used normal motion at 1440 and the guest reduced motion at 1728. Each selected teams, opened chat, clicked its heading, pressed Space, opened Sound, clicked Local sound and pressed Space again. Both stayed on the first line. Successive Escapes restored focus to Sound, then Room chat, then dismissed the explanation. The host’s draft retained “z ?”. After dismissal Space on the guest’s reading advanced both clients exactly one line. In One screen, Escape returned to Sound and left the explanation available at both widths. Clicking outside the mixer also dismissed it.

## Motion inventory delta

No new input bindings or travel. The order sheet accepts focus on its paper so removing it returns focus to its row. Chat keeps its short vertical slide from the rail and back, with immediate dismissal under reduced motion. The outgoing inert chat yields Escape to the next explanation. Sound closes its native popover back to its trigger. Existing inspection slips keep first refusal. Blocked global keys start no table motion or shared command.

## Mixer focus after review

Neon found the native popover still visible over Keyboard shortcuts and focus stranded in the debug shell. Reproduced the focus loss in Story & Sound. With the correction, clicking Local sound and toggling F8 kept focus inside the mixer in Tutorials at 1440 and Story & Sound at 1728. Escape returned to Sound in both.

In One screen and a new connected Prologue at both sizes, pressed ? from the mixer heading or a slider. The mixer closed before the shortcut sheet opened. Escape, ? or Close returned to Sound with the mixer closed. Both peers stayed on Coop’s opening line. Checked normal and reduced motion with zero document scroll. The mixer also closes when its reading pauses. No new motion bindings.

## Returning from keyboard help to chat

On e63ba7d4 in Campaign debug full view, hosted a private table, pressed /, typed “z ?”, tabbed to Send and pressed ? then Escape. The draft survived but focus landed on the document body. The inert table loses the entire chat rail, including its opener.

Rechecked the built fix in Campaign debug, then in two disposable browsers with local signaling at 1440×932 and 1728×1117. No document scroll.

- On Coop’s first line and while inspecting the board, opened help from Send, × or the chat heading. Escape, ? and Close returned to the restored Room chat button. Pressing / again showed the draft, including literal spaces, z and ?. Space and Z inside help left the reading and board unchanged. With Sound above chat, opening help from Local sound closed the mixer and returned to Sound on dismissal. From the table menu, dismissal returned to Keyboard shortcuts.
- Imported separate two-seat turn-one milestones with seed 41. In shared Prologue, repeated the chat checks on the active and waiting seats. Both kept four actions and the acting player’s tour stayed on step one. In shared January, the other player’s Z left the move to New York intact. Both browsers reached Draw second card after the host spent four actions and pressed Space twice. Help from chat on the draw step left the same card due.
- In January and again in One screen February and March, Z with no Undo left four actions. Help over Drive or ferry returned to the destination list, then Escape returned to the order. In February and March, Z on the list left three actions and Z after dismissal restored four. Drove between Washington and New York until no actions remained. Space and Z inside help left the turn alone. Escape returned to the unavailable order, Space ended actions, Z left the first draw due and Space drew one card.

No new bindings or motion. The existing shortcut sheet rises and fades. Once it releases focus, the current table’s restored chat opener takes focus without scrolling. A control that already holds focus keeps it. No shared command or draft submission is part of the return.

### Interrupted dismissal

Neon reproduced two cases on fc1d5f87. Reopening help 40 ms into its 180 ms fade lost the original trigger. Opening help from Full view with chat open sent focus back to chat. Reproduced both in Campaign debug and rechecked the fixes at both sizes.

- Full view retained focus after dismissal. Reopening during the fade focused Keyboard shortcuts again and kept the original return target. Checked Send in debug and the January board, × in the connected Prologue briefing, and the heading and Send during board inspection. The draft retained “z ?”. The same interruption from Local sound returned to Sound.
- On the January board, the restored Ping and Draw buttons also took focus when they opened help. A repeated ? keydown left the dialog up. Space and Z there left four actions and Close returned to the chat opener.

No new bindings or travel. A second press reverses the existing fade. Holding ? no longer toggles help repeatedly.

### Map tools on the same rail

Neon cleared both interruption findings on 3d72ff7f and found two more rail cases. Reproduced in Campaign debug on the seed 41 January board with actions spent. Undo last mark returned to the document body. Pressing G then ? and Escape left focus on the hidden drawing layer.

Rechecked in debug and hosted the built game at 1440×932 and 1728×1117. Drew a mark with D, Space and Right, pressed Escape and tabbed twice to Undo last mark. The 40 ms reopen returned there. Help during G, D and E cancelled the tool and returned to its visible button. Reopening from Send kept “z ?” in the draft. Neither the action count nor the document scroll changed.

In One screen, Space on the restored Ping button activated Ping. Escape returned to Ping. End actions exposed Draw first card and Space drew one card. The same fade and rail return apply throughout, with no new key binding or tool activation on dismissal.
