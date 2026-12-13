# Keyboard focus when Field files access changes

F09, P05. Built Chrome sessions at 1440×932 and 1728×1117, isolated profiles on a private local server. Only synthetic Prologue play saves, seed 42.

On `69b19156` the host took Agent 2. An observer requested away Agent 1, pressed Escape, opened Field files → Field manual, typed `page` and pressed Enter. Approval cleared the query and returned to 1/105 but left focus on the document body.

With the fix, checked the built Files debug desk first. Switching between Spectator and Reset at both sizes cleared the search and left focus on the outside button. Then exercised two shared rooms.

- Two seats, three clients. After approval the new controller could immediately type and press Enter again to reach 3/105. The original Agent 1 joined and requested Return to seat. The covering voter approved first. Both opened the manual and searched before the host approved. Both returned to 1/105 with an empty, focused Find in Field manual. The host kept the query, page 3 and search focus across Agent 1’s drive to Atlanta.
- Three seats. Shift+Tab from search to Close before approval kept Close focused through the reset. The host covered Agents 1 and 3, approved the return of Agent 1 and opened the search. Agent 2 gave final approval. The host kept Agent 3 and the same focused query on page 3. Escape cleared, then closed to Field files.
- Saved and reopened the two-seat recording in Replays. Searched to page 3 at frame 0, closed, stepped forward to Atlanta and searched again at frame 1. Closing returned focus to Field files. No document overflow observed at either size.

The existing key still discards the old folio. Only a removed control inside the spread can hand focus to the replacement search or, for an empty file, the selected tab. A disconnected desk or focus moved elsewhere cancels the handoff. No new input, object motion or cue. The empty-file fallback and a simultaneous chat or dialog capture were reviewed in code only.
