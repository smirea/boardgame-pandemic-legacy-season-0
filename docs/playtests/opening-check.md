# Opening alternatives · 2026-12-12

Partial M00, M01, B08, D03, E01–02, H05, H08 at `7dccac8`. Built with Bun, served by `bun run start` on worktree port 26241. Private Chrome profiles, one screen, reduced motion. Prologue results, report choice and budget fit 1440×932 and 1728×1117 without document scroll. No campaign saves from players, remote consensus, audio judgment or full mission playthrough.

## Played from fresh lobbies

- **Training, 1440.** In `/debug/table` → New table, rename seat 1 Lou, pick pink, leave Player 2 green. Draw 00-01 through 00-05, flip 00-02, advance Coop with Enter. Coop’s Notes appeared once. All seals were intact. Removing Airlift blocked the deal. Restore it and deal. Lou started as Research Assistant, Player 2 as Medical Conference Coordinator, both temporary. From an unedited exported copy, end actions, draw Washington and Toronto, draw threats Novosibirsk and San Francisco, begin Player 2’s turn.
- **Direct January, 1728.** Poster → New campaign → Play on one screen. Choose white for Agent, keep green for Player 2, Skip training → Begin January → Start January. Notes arrived without a training result or training readings. After 01-01 fit the Boater, sign Dr. Hayes and Dr. Bennett separately. The other two Allied pages received defaults. Read 01-02 through 01-05, answer Agree / Disagree / Agree and submit by keyboard. One Personnel entry retained all three answers. 01-06 waited for debrief. Player 2 started. Download backup → Save and leave → Replays → January in progress → End reached 27/27 with the same starter and hand.
- Both started in Washington, the only safehouse. Nine separate flips placed 3/3/3, 2/2/2 and 1/1/1 agents. Five Events, four cards each, then piles of 10/10/10/10/9 with one Escalation apiece. The projected objectives withheld the hidden city.

## Restored decisions

For the two original deals, use `createGameSession` with seeds 1459143655 (training) and 918574219 (direct January), join the two seats in order and repeat the choices above. At turn one after Begin turn, copy the world, set only matching teams’ `city` fields as below, then load `toSave(world)` via Table & Turns → Backup → Resume. For deck losses instead, move all but the first Player card to discard with `removePlayerDeckCard`, transfer one Incident token from supply to London and increment the incident count. Each fixture passed `violations`. These positions skip team assembly, travel or deck consumption. Used the table controls to resolve the objectives and debrief.

**Training.** Allied Paris and Soviet Novosibirsk. Acquire the sample for one action → 160, Paris to Lou’s hand. A separate action for Sabik → 214, Succeeding. Allied London alone instead → 166, Paris discarded. From the success lobby, Replay Prologue skipped the five cards, restored both objectives and dealt Leningrad under the sample. Lou started again. End actions, restore the short deck before Draw first card, then Begin debrief → 166, 150, Failing. No budget or surveillance. Against the pre-training lobby only RNG, Legacy cursor, readings and their counter, Notes and results differed. Month 0, attempt 1, funding 5, names, colors, cities, wardrobe, booklets, upgrades and seals matched.

Continue to January kept both training results. Turned booklet pages, fitted a Fedora, changed pink to Clinic Planner and signed Dr. Mercer, then signed green. Same assessment answers and funding as direct January. Player 2 started with an Allied identity.

**January.** Neutral Santiago alone disabled Acquire targets. Hover and engine refusal named São Paulo. Add Neutral São Paulo and one Soviet team as below. Question Soviet Scientists spent one action for both cities → 147, leaving three actions and Sabik active. Acquire again for the search. For the last row use the short deck from the unmodified turn and end actions.

| Position and input | Result | Evaluation, funding, shared budget |
| --- | --- | --- |
| Pyongyang → 210 → File 60 | Pyongyang to Player 2. Intelligence kept 60. Tore 61 with Enter twice. | Succeeding, 5 → 4, 3 |
| Restore checkpoint after reading both reports → File 61 | Kept 61, dragged down to tear 60. Same single card gain. | Succeeding, 5 → 4, 3 |
| Novosibirsk instead → 195 | Pyongyang discarded. Neither report offered, filed or destroyed. Advanced to February. | Adequate, 5 → 6, 2 |
| Cannot draw two → 131 then 195 | London gained one surveillance. Retry skipped signing and questions, retained answers, funded seven of nine Events and dealt a fresh target, again Pyongyang. | Failing, 5 → 7, 2 |

All four tallies led through 01-06 through 01-10 before spending. On 60, placed a London Visa on Dr. Hayes for one and confirmed forfeiting two. February retained it. Forked that recording at step 2 with Include the reading. Replayed 210, chose 61 and restored mid-tear. File report had already recorded the destruction. Finishing the tear added no second decision. Resuming the original kept 60 and the Visa.

## Limits and findings for the lead

- **Duplicate names, 1440.** Add players to four, swap seat 1 to white, remove Player 2, add a player. Seats 2 and 4 both say Player 4 in the lobby and signing picker. Distinct IDs still signed green and black. White accepted the custom name Delta. Four hands received two cards each.
- [Setup step 10](../game/rules/rulebook.md#10-choose-characters-and-aliases) allows character choice. Temporary jobs followed seat order regardless of color. No temporary occupation picker appeared. [01-01](../game/records/legacy/01-01.md) calls for all four passports. With two seats only two were editable before the others were filled automatically.
- A restored single-seat lobby allowed Begin January but required a second seat to start. Engine checks rejected unseated starts and skips, a fifth join and signing another color. All 12/24/24 ordered color assignments for 2/3/4 seats matched the projection and reached the assessment. All eight answer combinations persisted in separate engine trials. Omitting Q3 was refused. Separate two-person ballot checks required both votes for assessment and filing. In debug, Agent advanced 210 and Player 2 drew the next card locally.
- Checked against [Acquire targets](../game/rules/rulebook.md#acquire-targets), [After the game](../game/rules/rulebook.md#after-the-game) and [210](../game/records/debrief/210.md). Re-dispatched 122 commands across 15 local recordings including overlapping forks. Serialized worlds matched every recorded frame and passed invariants. All six root checks passed, including 146 logic tests.
