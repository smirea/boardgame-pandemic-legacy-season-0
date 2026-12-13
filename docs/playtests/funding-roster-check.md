# Changing players and funding between games

December 13 · H08, D03, E01 and V04, partial · built `f7d33066`. **[Recording roster corrected](replay-roster-check.md)** after this rehearsal. The deals and the recordings themselves agreed with the saved positions.

## A completed recording takes the next roster's names

Shortest witness at 1440×932 in One screen, using the January upkeep below. Finish upgrades, confirm, remove Sol in the February lobby, let the save settle and reload. Choose Save and leave → Replays. January lists Rue and Lin. Open it and press End. At 3/3 the lobby still has Rue, Lin **and Sol**. No February start needed.

In the private February room below, after the lobby reload and second deal, both February rows listed Rue, Dana, Sol and Lin. Dana first joined **after** attempt one. In playback, attempt one ended with the correct three names at 50/50. In the shared January run without a lobby reload the old row kept all three names after Sol left and February listed two. The [session](../../apps/ui/src/lib/session/session.svelte.ts) restores a saved record into `#record` even at the lobby. [describeReplay](../../apps/ui/src/lib/session/replays.ts) takes names from the supplied world's current seats. Reported to the lead.

## Scope and starting positions

The [calendar](../game/rules/rulebook.md#game-calendar-and-funding), setup steps 7 and 10 and Check Objectives in the [rulebook](../game/rules/rulebook.md) give the bounds, deal sizes, character choice and retry. The first excess over ten opens [14](../game/records/tile/b9ee67.md). Opening the case gives [six upgrade units](../game/records/tile/5e0070.md). They do not buy six Events. Controller consent follows [007](../design/directives/007-rebuild.md#table-knowledge-and-covering-a-seat). Host color swaps and seat requests describe this build's controls.

Used [milestones](../../packages/game/src/scenarios.ts) with seed 42 and three seats. On copies, staged endings as in [endFixture](../../apps/ui/src/lib/debug/table.ts) and used the engine's CONTINUE. Assigned the table rows to three disposable browser IDs named Rue, Lin and Sol before import. All imported positions passed `violations`. No earned saves.

- **Floor.** Set January play funding to 1 and mark both objectives complete. The Succeeding result kept 1 → 1. Export at upkeep with four units. January normally starts at five. This deliberately forces the lower bound.
- **Cap.** From February play with nine funding, stage deck exhaustion with both objectives active. Export before debrief. On an engine copy, Failing gave 10, Door 14 pending. Opening gave nine upgrade units and ten unlocked Events. As a control, change the original nine to eight before the same loss. Eight plus two gave 10, Door 14 unopened and three units. The exact-ten control was engine only.

Ran Table & Turns first at both sizes. From four-person January Spend Budget, forfeited four, replayed January, passed the briefing and turned nine Threats. At 1440 removing Airlift showed 6/7 and required one more. Restored seven. At 1728 replaced Airlift with Weekend Rendezvous. Dealing reached turn one on both.

## January to February at one

Imported the floor backup through Continue → Import a backup → Host online with a password. After three confirmations Sol left the seat in the lobby and watched. Rue and Lin started February. Followed the Legacy draw, Disrupt Trial rule and references through Briefing complete. Both agreed to set up. Nine Threats led to 1/1. Sol saw Waiting for the table. Lin proposed the deal and withdrew. Rue removed A Holdover from the War. Both saw 0/1 and Choose 1 more Event. Lin selected Forecast. They agreed separately. Each received four cards. The backup had Forecast in the deck and no other Event in deck or hands.

In a separate three-seat One screen run, Enter on locked Airlift left 1/1 unchanged. Removed Holdover, selected Airlift and reloaded. Airlift alone remained checked among nine. Dealt three cards each, including Airlift to Sol. In playback, 29/30 showed 1/1 and 30/30 reached Sol's turn. In the shared run January ended at the three-seat lobby and February opened at the two-seat lobby, reaching Lin's turn at 30/30.

## February retry at ten

Hosted the cap backup in another password-protected room. Dana initially observed without a debrief vote. All three agreed to begin. Followed 169, pockets 46 and F, exposure in Lagos, Cairo and Leopoldville and the report showing 9 → 10. Opened 14. Rue confirmed Open and Lin and Sol agreed. Peeled 19, filed the award, followed the replacement objective and agreed to review the budget. With nine unspent, two Finish votes still left the shop open. The third exposed the award for destruction. Two Enters tore it and reached attempt two.

1. Lin voted to replay. Sol left the seat, clearing the vote. Lin left too. Rue saw Invite a second player to start. Dana took seat two, Sol returned to three and Lin took four. The host's checked passports in seat order were Black, Green, Pink and White.
2. Disconnected Sol. Dana requested Cover seat. Rue approved and Lin declined. Sol stayed away. On a fresh request both approved. Dana controlled two seats with one Start vote among three people. Sol rejoined with the same ID and requested Return to seat. Rue and Lin approved. Dana still had to approve. That returned control and cleared Start, leaving four Waiting.
3. Assigned Black to Lin, swapping Rue to White. Sol voted Start. Assigning Pink to Dana swapped Sol to Green and cleared the vote. Save now and a host reload restored all four people and White, Pink, Green, Black respectively. Three Start votes waited for Rue. The fourth reached Briefing complete without repeating February's opening. All four agreed to set up. Quarantine an Exposed City in Africa replaced Disrupt the First Trial. Investigate Soviet Scientists remained.
4. Nine flips led to 10/10 including Diversion. Lin proposed Deal. Sol removed Forecast, clearing the vote and requiring one more. Sol restored Forecast. Three votes left Dana waiting with Agree to deal. Dana's vote dealt two cards each. Dana held Weekend Rendezvous and Sol held Bureaucratic Entanglements. Eight further Events remained in the deck. The prior result still listed Black, Green and Pink.
5. Sol began with Undo unavailable, drove Washington → Atlanta and undid the drive. Washington, four actions and the same hand returned. In Replays the first attempt showed the destroyed award at 49/50. Attempt two began with the changed four-seat lobby, showed 10/10 at 13/17, the deal at 14, Atlanta at 16 and Washington at 17. Lobby edits sit between the recordings.

On the floor and cap recording frames, `reject` refused an overfull pick, an observer pick, early confirmation, leaving, reassignment and Undo during funding. A duplicate pair at ten was also refused. `replayRecording` matched the exported worlds for the first February finish (5 commands), two- and three-seat floor deals (13 each), four-seat retry deal (13) and retry after Undo (16, including the deal).

## Limits

Ran `bun run start` on private worktree port 48241 with local WebRTC signaling. Used 1440×932 reduced motion and 1728×1117 normal motion, with no document overflow at sampled lobbies, funding and replay stops. The six root checks passed including 205 tests. Build warned about chunk size. No UI tests or production changes. This covers staged transitions, not natural funding progression, December, every Step 1 instruction, remote networks, sound or a frame-by-frame motion audit.
