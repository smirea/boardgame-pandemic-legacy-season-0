# Training timeout and January retry · December 13

M00, M01, E01, E02 and D06 at `6f314d90`. Built with Bun and served on the worktree’s private loopback port. Used Chrome at 1440×932 with ordinary motion and 1728×1117 with reduced motion. Both fit without document scroll. All six root checks passed, including 223 tests. No earned saves or live rooms.

## Reproduce the positions

Use `createMilestoneScenario` with `prologue-play` and `january-play`, two players and seed 42. Clone each turn-one world. For each, call `resolveIncidentWave(world, addAgentsToCity(world, "london", 4 - game.locations.london.agents))`. Keep the first Player card and move each other card to Player discard using `removePlayerDeckCard` and a discard push. Both had Lagos in Game End. Export `toSave(world)`. Resume each in Table & Turns, then use Continue → import → One screen from Home. Use End actions, confirm, then End mission.

For the win, download the actual January retry after Begin turn. Clone only its world. Put neutral-1 in Santiago, neutral-2 in São Paulo and soviet-1 in Pyongyang, the new hidden target. Import this fresh save separately in the same two modes. All three staged worlds passed `violations`. This replaces deck consumption, the cause of the Incident, team assembly and travel. The retry setup and both Acquire actions were played. The win recording begins at that separate position.

## Training

[After the game](../game/rules/rulebook.md#after-the-game) limits training to steps 1, 4 and 6. The result showed 0/2 and the exhausted deck. [166](../game/records/debrief/166.md) and [150](../game/records/debrief/150.md) preceded Failing. The report promised one return to Threat discard. The new deal replaces the old piles, so this checks the report wording only. Funding stayed at five and London had no surveillance. The lobby focused Continue to January.

Chose Replay Prologue. No repeated Legacy readings. Flipped nine Threats, dealt five funded Events, took Clinic Planner, returned it and chose Hospital Administrator and Research Assistant. Agent 2 began in Washington, drove to Atlanta, ended actions and drew both Player cards. Pyongyang and Bombay were the Threats. Began turn two as Agent 1 with Hospital Administrator. The backup retained one training result and one set of 00-01 through 00-05.

In Replays, chose the **complete** training entry and pressed Play at 1×. At both sizes Mission Ended at 2/6 preceded 166 at 3/6 by about 5.2 seconds, sampled from the page text every 50 ms. Then came 150, the report at 5/6 and the lobby at 6/6. No seeking or advancing by hand.

## January

- The timeout gave 131 then [195](../game/records/debrief/195.md). Karachi went to Player discard. Failing raised funding from five to seven. London gained one surveillance. At Budget, Lagos was in Threat discard and Game End was empty. [01-06](../game/records/legacy/01-06.md) specifies the first game. Drew it and the four Events through 01-10 once.
- With both points unspent, Enter on Finish upgrades focused Review. Tab → Enter confirmed. In debug and One screen the next focus was Replay January. Hosted the Budget backup twice on local signaling, claimed both seats in distinct profiles and approved the guest. Voted host first, then guest first in the second room. At 1/2 the host focused the waiting message and the guest in the reverse run focused Withdraw. After unanimity both focused Replay January in both runs. In the second room Enter from each moved both to Set up the board. No lasting focus loss reproduced.
- On one screen the retry went directly to setup. Nine flips, seven of nine Events, Agent 2 first, both objectives active. All three Agree answers and the 01-05 Personnel entry remained. Acquire targets → Question Soviet Scientists spent one action for both cities and opened 147. The second acquisition opened [210](../game/records/debrief/210.md). Pyongyang entered Agent 2’s hand once, bringing it to five. Drew both Operations cards. Filed 60 at 1440 and 61 at 1728. Enter twice tore the other report. Mission Accomplished showed 2/2. Begin debrief gave Succeeding, funding seven to six. Tore both objectives together and went straight to Review the budget. The Legacy cursor stayed at 15. Forfeiting three points focused Start February.
- At 1× both first-loss replays showed Mission Ended at 2/19, 131 at 3/19, 195 at 4/19, Failing at 5/19 and the retry lobby at 19/19. The completed 1× win recordings showed the filing choice read-only, the destruction, the result at 11/18, report at 12/18, objective tear, Budget and February at 18/18. After playback, reopened the original January attempt-two Turn 1 in both profiles. Both downloaded worlds deep-matched the original retry backup, with one failure, no destroyed report and teams still in supply.

## Evidence boundaries

Replayed the commands in five downloaded backups with `replayRecording`. Repeat training through turn two, first Budget, retry turn one and the two winning Budgets matched their saved worlds across 23 + 3 + 12 + 4 + 4 commands. All five final worlds passed invariants. Separately reconstructed `loadReplay` positions. The current evaluation first appeared at tally and held through Budget, Failing at positions 5–17 and Succeeding at 12–16. The wins retained both results. This checks disclosure state, not continuous music or audible quality.

Chrome blocked WebGL context creation after repeated scene loads and showed 500 Internal Error. Reopened copies of the private browser storage in a fresh Chrome process with 3D domain blocking disabled for January playback. No product changes. The shared checks cover the votes and retry handoff only.
