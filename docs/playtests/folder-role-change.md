# Open files when a seat changes hands

December 13, 2026 · D04, B04, D07, V04 · built from `674b3253`

**Keyboard focus falls to the document body when a reader gains or loses their only seat.** The manual stays open and resets to its first page. Both sizes showed this on gaining access. I also saw it on losing access at 1440×932. The old search was disconnected and focus was still on the body several seconds later. Tab on the new holder’s 1440×932 screen reached the empty search. Escape after the return reached Field files on both screens. Reported to the lead.

## Reproduce the change

I used [BrowserHarness](../../scripts/interaction-harness.ts) with separate temporary Chrome profiles, muted output and the production Bun build bound to loopback by a temporary preload. First I used Backup → Resume in Table & Turns. At 1440×932 I opened Decks → Inspect 6 known threats and escaped to Decks. I opened Field files → Field manual and escaped at 1728×1117 to Field files.

The disposable backup used `toSave(createMilestoneScenario("prologue-play", { seed: 42, playerCount: 2 }))` with `peekThreatTop(game, 6)` and a new recording. This stages team knowledge directly. It does not exercise playing Forecast. For online play I matched the synthetic seat IDs to the profiles’ generated player IDs. An earlier import with unmatched IDs showed both seats away. Agent 2 used Continue → import → Host online. Agent 1 and an observer joined the listing over local WebRTC. I checked the seat controls and orders before proceeding.

1. With both owners present the observer’s menu listed both names without Request seat. Decks showed the discards and Game end area without Inspect. Agent 1 could inspect Paris, Saigon, Manila, San Francisco, Bangkok and São Paulo in order. Escape returned to Decks.
2. Navigate Agent 1 to the poster. The observer now sees Agent 1 · Away and Request seat. Request it, escape from the menu and open Field files → Field manual. Search for “page” and press Enter. This gives Match 2 of 104 on 3 / 105, part 1 of 2. Have the host approve while the search has focus. The folder reset to 1 / 105 with the focus failure above. After closing it the new holder could inspect all six faces. Repeated with the observer at each size.
3. Rejoin as Agent 1. The original owner had Return to seat and no Inspect. Request the return. Have the covering player approve first. The host saw one check and one outstanding vote. With the host still waiting, both remote readers opened the same manual search. On final approval both searches reset. The original owner at 1728×1117 regained End actions and the covering player at 1440×932 lost the seat.
4. Repeat the return with the covering player opening Known threats after approving. At each laptop size I sampled animation frames around the host’s final approval. The last frame with End actions had six threat labels in the dialog. The first without it had zero, an inert outgoing dialog and focus on a button. The dialog disappeared about 0.2 seconds later. Focus settled on Decks and reopening it offered no Inspect.

The menu and folder are separate modal interactions. I opened the folder between the request or first vote and the final approval. A connected owner could not be displaced by an observer. A returning owner needed the covering person’s consent as well as the host’s. See the [seat eligibility rules](../../apps/ui/src/lib/session/attendance.ts).

## Staying seated

- **Extra seat.** In a second import with three seats and the same seed, Agent 1 requested Cover seat for absent Agent 3. The host saw Agent 1 already checked. At 1728×1117 the same focused search input and match survived approval and resizing to 1440×932. The menu showed Agent 1 · You and Agent 3 · Played by you. With Known threats open I took the host to the poster. The guest saw the retry notice and retained the focused spread. After the host returned to `/#table` and reloaded, Escape reached Decks and both assignments were intact. Leave room made both seats Away with Cover seat available.
- **Two handoffs.** In the two-seat room Agent 2 at 1440×932 kept the same focused search through Agent 1’s Atlanta drive, tab replacement, draws of Cover of Darkness and Cairo, Paris and Saigon threats and arrival at turn 2. Agent 1 at 1728×1117 did the same through Agent 2’s turn, Havana and Algiers, Manila and San Francisco and arrival at turn 3. Each reader retained Match 2 of 104. Escape cleared the query and a second Escape reached Field files. Deck counts went from 49/39 to 47/37 to 45/35. Only Bangkok and São Paulo remained in Known threats. Agent 1 began turn 3 in Atlanta with four actions.

## Interruptions

- **Signaling stopped.** With the production server stopped and “Table connected · Restoring invites” visible, the host sent “Check the folder” at 1728×1117 and “Keep the page” at 1440×932. The connected guest at the opposite size and the 1440×932 observer each showed both lines once before restart. The menu returned to connected. This complements the [guest-to-host check](remote-room-check.md).
- **Host absent.** With Agent 1’s manual search focused at 1728×1117, taking the host to the poster produced “No host on the last check · Retrying”. The same focused input, query and match survived the host’s return and reload. This preserved the existing role.
- **Replacement tab.** After the Atlanta drive I joined from a second tab in Agent 1’s 1728×1117 profile with Known threats open in the first. The old tab focused Try this room again. Its previous spread remained in the inert DOM. The accessibility tree exposed the replacement warning without Known threats or the Paris and Saigon labels. The replacement showed three actions and one Atlanta drive. Retrying and joining from the original reversed the warning and continued the same turn. This was the same identity, not a transfer to an observer.

Sampled document dimensions matched both viewports. All six root checks passed, including 225 tests. No changed bindings, controls or motion. These observations cover the built UI on one machine. They do not establish packet secrecy, every transition frame, spoken output or WAN behavior. See [version recovery](version-15-room.md), [folder transfers](reserve-flight.md) and [seat menu focus](seat-menu-return.md) for adjacent checks.

## Follow-up after review

The two handoffs above changed the active player while each reader still held just one seat. Covering Agent 3 also left Agent 1 in the foreground. To check a change of the reader’s own operative I ran new three-seat rooms. I used 1440×932 with ordinary motion and 1728×1117 with both ordinary and reduced motion across these runs. Table & Turns is solo. In debug Decks → Threat spread, switching Viewer from Agent 1 to Spectator replaced the six Forecast positions and ordering controls with “Only seated players can inspect the deck” and “Agent 1 chooses the order.”

### Two more findings for the lead

- **Focus when Inspect disappears.** With Agent 3 hosting, Agent 2 present and Agent 1 away, an observer requested Agent 1. Agent 2 approved. The observer left Decks open while the host approved. Inspect 6 known threats appeared in place. Neither view had a Threat risks list in this position. Agent 1 rejoined and requested the seat back. After both other guests approved, the covering guest opened Decks again and used Tab to focus Inspect. Final host approval removed the button, left Field supplies open and dropped focus to the body. Escape returned to Decks. Reproduced at both sizes. At 1728×1117 I also repeated the manual search on gaining and losing the only seat. Both resets left focus on the body.
- **Replaced tab flashes the old table.** At 1440×932 I replaced Agent 1 with Known threats open. In the hidden original tab the alert coexisted with the live table, canvas and six inert labels at about 1.8 and 3.6 seconds after Join. They remained on foregrounding and 120 ms later and were gone by the sample 600 ms after that. At 1728×1117 I replaced Agent 2 with the manual open. The first screenshot after bringing the old tab forward showed the recovery buttons over the legible manual and map. The warning was hard to read. The table was gone at the check 700 ms after capture. This is a visible interruption for the same identity. I did not see another person’s new view in the replaced tab.

### During a draw

The observer covered Agent 2 while Agent 1 remained active. Agent 2 rejoined and requested the seat back. Agent 1 and the covering player approved, leaving the host’s vote outstanding. The covering player opened Known threats. Agent 1 drew and the host approved during the flight. Repeated the claim and return for the second draw.

| Guest | Moving card | First sampled flight with six labels | Same flight with zero labels | Board idle |
| --- | --- | ---: | ---: | ---: |
| 1440 ordinary | Leopoldville | 150 ms | 374 ms | 917 ms |
| 1728 reduced | Shanghai | 161 ms | 413 ms | 511 ms |

Times start at the first sampled frame before each draw. The spread retained focus but lost the six labels while the card was moving. At rest focus returned to Decks. The hand grew from three to five cards and the log showed each draw once. The deck went from 48 to 46. The room was waiting for two Threat draws.

### Switching operatives without losing access

With Agent 3 hosting, Agent 2 requested the absent active Agent 1. After sending the request, the guest reopened the manual and searched before host approval. The foreground hand switched from Medical Conference Coordinator to Research Assistant and End actions appeared. The original input kept focus, “page” and Match 2 of 104 at both sizes. On the return at 1440×932 the same search survived the reverse hand change and End actions disappeared. At 1728×1117 I held Known threats open for the return. All six labels and focus on the dialog survived.

For a turn-driven switch, host as Agent 1 and join as Agent 3. Cover the absent Agent 2 with host approval. During turn 1 the guest still sees their Hospital Administrator in front. Open the folder there and let the host end actions, confirm and draw Leopoldville, Shanghai, Paris and Saigon. At turn 2 the guest’s foreground hand becomes Agent 2, Medical Conference Coordinator. At 1728×1117 I closed the manual and pressed Begin turn. The log showed Turn 2 · Agent 2 once and the guest could use Coordinate.

At both sizes I repeated the handoff with each inspection open separately.

- **Field manual.** The same focused input kept “page” and Match 2 of 104 through the Saigon flight and the hand change. I saw this at 1440 ordinary and 1728 with both motion preferences. Two Escapes returned to Field files.
- **Known threats.** With ordinary motion at both sizes, the spread stayed focused. Frame samples showed six labels until the board settled after Paris, five while Saigon moved and four at rest. Manila, San Francisco, Bangkok and São Paulo remained. Escape returned to Decks · 46/37.
- **Rejoin.** Before Begin turn I took the host to the poster and back twice. At 1440 the same focused manual search survived the retry notice and reconnect. At 1728 the focused spread retained the four remaining labels. The guest’s menu still showed Agent 2 · Played by you and Agent 3 · You.

The role changes here used live approvals. Host reconnection and tab replacement preserved identity and were separate interruptions. The searches cover the ordinary manual, leaving other folders, decision forms and nonempty risk lists outside this run. The mid-flight return used Player draws. I did not combine it with a pending Forecast choice. No controls or bindings changed.

## Returning from an inspection after access changes

Rechecked the integrated game after `0dc8b080` in three fresh local browser sessions on the production Bun build. Two seated players and an observer used an isolated January copy. The host played Forecast and moved Saigon behind Tokyo. We repeated the return at 1440×932 and 1728×1117, swapping host and guest widths.

- Before the Decks repair, returning a seat while its covering player focused Inspect 2 known threats removed the button and left focus on the document body. Escape could still reach Decks.
- After the repair the observer requested the absent seat, exited the menu, searched the Field manual for `page` and pressed Enter for Match 2 of 104. On approval, focus stayed on the new empty Find in Field manual input at both sizes. Escape returned to Field files. In a separate 1728 run both remote people had this search open while control passed back. Both received an empty, focused search and Escape reached Field files. See the [folder repair](folio-focus.md).
- The original holder rejoined and requested the seat. The covering player approved first, escaped, opened Decks and tabbed to Inspect 6 known threats. When the host approved, the button disappeared and Close inspection took focus inside the still-open supplies sheet. The discard buttons remained available. Escape returned to Decks. The original holder regained End actions. No document overflow at either size.

The fallback also covers a focused discard that becomes unavailable when a packet starts moving. The observed access change concerns the known-card button. The replacement-tab case is separate.
