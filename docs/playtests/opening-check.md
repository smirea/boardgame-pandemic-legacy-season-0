# Opening alternatives · 2026-12-12

Partial M00, M01, B08, D03, E01–02, H05, H08 at `7dccac8`. Built with Bun, served by `bun run start` on worktree port 26241. Private Chrome profiles, one screen, reduced motion. Checked both openings with two seats, January replay, Prologue results, report choice and budget at 1440×932 and 1728×1117 without document scroll. No player saves, remote consensus, audio judgment or full mission playthrough. Gestures and layout are live observations. Recordings preserve game commands.

## Played from fresh lobbies

- **Training.** At 1440 in `/debug/table` → New table, rename seat 1 Lou, pick pink, leave Player 2 green. Draw 00-01 through 00-05, advance Coop with Enter. Coop’s Notes appeared once. All seals were intact. Removing Airlift blocked the deal. Restore it and deal. Lou started as Research Assistant, Player 2 as Medical Conference Coordinator, both temporary. From the unedited export, end actions, draw Washington and Toronto, draw threats Novosibirsk and San Francisco, begin Player 2’s turn. At 1728 with default seats, Show front / Show back on 00-01 switched between setup and Mission Briefing. Player 2 started that deal.
- **Direct January.** Poster → New campaign → Play on one screen. Choose white for Agent, keep green for Player 2, Skip training → Begin January → Start January. Notes arrived without training results or readings. At 1440 I flipped 01-01 from passport instructions to STOP and back. Fit the Boater, sign Dr. Hayes and Dr. Bennett separately. The other two Allied pages received defaults. Read 01-02 through 01-05, answer Agree / Disagree / Agree and submit by keyboard. One Personnel entry retained all three answers. 01-06 waited for debrief. Player 2 started. Save and leave → Replays → January in progress → End reached 27/27 at both sizes. Used Download backup at 1728 for the branches below.
- Both started in Washington, the only safehouse. Nine separate flips placed 3/3/3, 2/2/2 and 1/1/1 agents. Five Events, four cards each, then piles of 10/10/10/10/9 with one Escalation apiece. The projected objectives withheld the hidden city.

## Restored decisions

For the original deals use `createGameSession` with seeds 1459143655 (training) and 918574219 (direct January), join in order and repeat the choices above. After Begin turn, copy the world, set matching teams’ `city` fields as below, then load `toSave(world)` via Table & Turns → Backup → Resume. For losses instead move all but the first Player card to discard with `removePlayerDeckCard`. Each fixture passed `violations`. These positions skip assembly, travel or deck consumption. Used table controls for acquisitions and debrief.

**Training.** Allied Paris and Soviet Novosibirsk. Acquire the sample for one action → 160, Paris to Lou’s hand. A separate action for Sabik → 214, Succeeding. Allied London alone instead → 166, Paris discarded. From the success lobby, Replay Prologue skipped the five cards, restored both objectives and dealt Leningrad under the sample. Lou started again. End actions, restore the short deck before Draw first card, then Begin debrief → 166, 150, Failing. No budget or surveillance. Only the random state, Legacy cursor, readings and their counter, Notes and results differed from the pre-training save. Month 0, attempt 1, funding 5, names, colors, cities, wardrobe, booklets, upgrades and seals matched.

Continue to January kept both training results. Turned booklet pages, fitted a Fedora, changed pink to Clinic Planner and signed Dr. Mercer, then signed green. Same assessment answers and funding as direct January. Player 2 started with an Allied identity.

**January.** Neutral Santiago alone disabled Acquire targets. Hover and engine refusal named São Paulo. Add Neutral São Paulo and one Soviet team as below. Question Soviet Scientists spent one action for both cities → 147, leaving three actions and Sabik active. Acquire again for the search. For the last row use the short deck from the unmodified turn and end actions.

| Position and input | Result | Evaluation, funding, shared budget |
| --- | --- | --- |
| Pyongyang → 210 → File 60 | Pyongyang to Player 2. Intelligence kept 60. Tore 61 with Enter twice. | Succeeding, 5 → 4, 3 |
| Restore checkpoint after reading both reports → File 61 | Kept 61, dragged down to tear 60. Same single card gain. | Succeeding, 5 → 4, 3 |
| Novosibirsk instead → 195 | Pyongyang discarded. Neither report offered, filed or destroyed. Advanced to February. | Adequate, 5 → 6, 2 |
| Cannot draw two → 131 then 195 | London gained one surveillance. Retry skipped signing and questions, retained answers, funded seven of nine Events and dealt a fresh target, again Pyongyang. | Failing, 5 → 7, 2 |

All four first-attempt branches presented 01-06 through 01-10 before spending. On 60, placed a London Visa on Dr. Hayes for one and confirmed forfeiting two. February retained it. Forked that recording at step 2 with Include the reading. Replayed 210, chose 61 and restored mid-tear. File report had already recorded the destruction. Finishing the tear added no second decision. Resuming the original kept 60 and the Visa.

**Incident and retry recheck, 1728.** Initial deck losses staged one London token and incident count with an empty Game End area. Repeated both with `resolveIncidentWave(world, addAgentsToCity(world, "london", 4 - game.locations.london.agents))` instead. Lagos (training) and Havana (January) went to Game End. Both reports showed one card returned to Threat discard, matching [step 4](../game/rules/rulebook.md#4-check-game-end-area). London gained surveillance only in January. Confirmed unspent budget, replayed January, included seven Events in the deck and shortened the deck again without a new incident. Another 131 and 195 led to Failing, funding 7 → 9, budget 2, then February attempt 1. No repeat unlocks or third attempt.

## Limits and findings for the lead

- **Training totals carry over.** Both results say month 0, attempt 1. At January turn one, `viewFor` reported two games, two turns and one incident in `campaignStats`, versus zero for all three on direct entry. Monthly game and rating counts stayed zero. Final scoring skips month 0.
- **Rules discrepancies.** The stored `prologue-end` reading says the card returned to the Threat deck. The engine and report use the discard pile. The game discarded Paris on [166](../game/records/debrief/166.md), although neither that entry nor the generic acquisition rule instructs a discard. [195](../game/records/debrief/195.md) does.
- **Duplicate names, 1440.** Add players to four, swap seat 1 to white, remove Player 2, add a player. Seats 2 and 4 both say Player 4 in the lobby and signing picker. Distinct IDs still signed green and black. White accepted the custom name Delta. Four hands received two cards each.
- [Setup step 10](../game/rules/rulebook.md#10-choose-characters-and-aliases) allows character choice. Temporary jobs followed seat order regardless of color. No temporary occupation picker appeared. [01-01](../game/records/legacy/01-01.md) calls for all four passports. With two seats only two were editable before the others were filled automatically.
- **One seat can permanently skip training.** Restore a seed 42 lobby with just p1 joined. Skip training → Begin January commits month 1 and removes training before a second player can agree. Start January requires two seats.
- Engine checks rejected unseated starts and skips, a fifth join and signing another color. All 12/24/24 ordered color assignments for 2/3/4 seats matched the projection and reached the assessment. All eight answer combinations persisted. Omitting Q3 was refused. Two-person ballot checks required both votes for assessment and filing. In debug, Agent advanced 210 and Player 2 drew the next card locally.

Checked [Acquire targets](../game/rules/rulebook.md#acquire-targets), [After the game](../game/rules/rulebook.md#after-the-game) and [210](../game/records/debrief/210.md). Neon XHigh independently confirmed 122 commands across 15 recordings including overlapping forks. After review I replayed another 22 commands across four incident and retry recordings. Serialized worlds matched every recorded frame and passed invariants. All six root checks passed, including 146 logic tests.

## Follow-up after `9946e73`

- At 1440×932 and 1728×1117 a restored single-seat lobby initially let Lou select Skip training and commit January. After the change only Add player was available there. With two players Skip training opened the confirmation. Adding a third player cancelled it. Confirming afresh opened January at 3/4. Neither viewport scrolled. The replacement name case is in the [network rehearsal](network-check.md).
- Took a controlled Prologue timeout, started training again, dealt and staged a second timeout before entering January. Both month-zero results were inspectable. Projected games, turns, incidents, outbreaks and escalations were all zero. Step 4 now names the Threat discard for new reports. Historical copies preserve the words and moves originally recorded.
- Ran the same misses and timeouts before and after the correction in seven seeded scenarios. Across three players and an observer, 166, 149, 134 and 117 showed the missed city without discarding it. An unidentified timeout kept it hidden. For 161, 193 and 195 both routes showed the city in the Player discard. At both sizes spent an action on the Prologue miss and saw Prague in the log, then began a separate February debrief and reached 149 and the tally without revealing San Francisco.
- The recording CLI matched all 29 final saves, including the older one-seat skip. These were isolated rule and presentation checks. Temporary occupations and reserve booklets still need separate play.

## Temporary cards after `d92442a`

- The new **Prologue — Temporary aliases** milestone in Table & Turns stops after the deal. At 1440×932 and 1728×1117, took Clinic Planner on one screen. Pressing Enter on its face again kept it with Agent 1. Tab → Enter on Return put focus on that face and reopened Agent 1’s choice. Board inspection showed the identity pending. Took Medical Conference Coordinator, Hospital Administrator, Research Assistant and Clinic Planner in that order, then began the first turn and reached Drive or ferry. No document overflow.
- Joined one 1728×1117 host with two 1440×932 peers using an isolated backup at the same decision. Martin and Nina both tried for Hospital Administrator. Martin alone got the card, then returned it. Nina held Clinic Planner and Clare took Hospital Administrator. Reloading the host kept both choices and all three screens waited for Martin. His Research Assistant started play. Checked each person's own role and began Clare's first turn.
- At seed 42, replayed six histories across two, three and four seats. The three original games took 33 commands, the three new ones 48 including a release and reclaim. The recording CLI matched all six final saves. The Player decks and first players matched by player count. Checked the CLI option keys for a claim, return and new holder. The separate earned histories replayed through July setup with all 1,482 commands intact. The original players did not repeat training.
- Table protocol 6 requires both ends to understand temporary choices. The save still uses the same alias and holder fields. Old assignments already on the table stay in place. Return buttons are separate from the faces so fast clicks cannot hand back a freshly claimed card.

## Signing the spares after `379ccd1`

The January order to fill out four passports now includes the unclaimed set. April and August use the same signatures and filing vote. The CLI accepts an explicit batch before the first signature, as used by scenario preparation. Once a signature is present, the remaining booklets must be signed and the signed names and occupations must match at filing. The live host rejects batch shortcuts.

- Reproduced a two-seat January closing the instant Agent 2 signed at both laptop sizes. Repeated with two reserve slots, entered custom names, opened one signed booklet from review and returned to that portrait with Escape. Checked the long name in the 1440×932 and 1728×1117 review. Four-seat August went straight from the final personal signature to review at both sizes.
- In an isolated three-seat April room, the two guests submitted different names for the spare nearly simultaneously. Only the accepted one reached the review. A host reload preserved all four signatures and cleared incomplete votes. Checked voting, withdrawal and unanimous advance. Losing a concurrent personal submission originally left only a brief notice. After the fix the retry message stayed next to the draft and keyboard focus followed the first spare when it became available.
- In two-seat January the observer could inspect all booklets and see both votes, with zero enabled gear, signature or voting controls. Clare changed the first spare’s face to Frank, Martin signed the other. Both agreed to file. Both players reached the next card and the observer correctly waited. During the shared fitting, Martin’s face row moved when Frank was claimed. Tracked separately in F01.
- Checked each signature count from zero through four with every seated viewer plus a spectator in January, April and August for two, three and four players. All 180 combinations matched. Nine historical recordings with automatic filing and nine with explicit signatures and filing reproduced the original saves across 72 commands. Replayed 1,482 earned commands separately. These opening rehearsals do not add any campaign progress.


## Shared seats and the first player

After `1c26c47`, used the built game in three private profiles on loopback. Nina left the Prologue deal and Clare approved Martin covering her. Previously taking Research Assistant cost Martin his Return button as soon as the table moved him to Nina’s choice. Giving Nina Hospital Administrator then left him only his own Return.

Repeated with Martin at 1440×932 and 1728×1117. He could now return one, then the other and claim different cards for both seats. Clare had neither Return and took the last seat’s choice to start turn one. No document overflow.

The two timing cases used the same staged November deal. The current game used no first-player draw until the last choice. The old mid-deal save kept the draw already made. The projected setup hid that draw. Both produced the identical turn-one world and random state after the same three choices. In Table & Turns at both laptop sizes I loaded the last pending choice, inspected the board (“Together · Setup”), returned and chose Alex Novak. Only then did the board identify Agent 3 for turn one. The recording CLI verified 28 commands across five controlled backups, including the previous November deal and the new one. All 192 scenario, seat and seed combinations still opened. These rehearsals did not change the ongoing campaign.

### Who can see the first player

At both laptop sizes, opened a staged April backup using the earlier deal. Agent 2 had the Shortwave Radio and was due to start. Before Agent 3 chose Robin Cruz, the board said Together and Setup. Europe’s objective gave no price or safehouse exception. Returning to the aliases, taking Robin and reopening the objective showed Agent 2 and the option to use any safehouse. No document scroll.

Changing only the hidden starting seat among all three candidates left the complete projection identical for each player and a spectator. A backup requesting another draw with everyone already chosen was refused. All 192 scenario, seat and seed combinations passed. The isolated import sweep reopened 1,957 saves and 13 separate recordings.

### Claiming a portrait and signing the photo in view

Using an isolated January save with three people, reproduced **Walter · Assigned to Reserve 1** on an unsigned spare at 1440×932 and 1728×1117. Grant was assigned to Nina. After the correction in Table & Turns, Walter was available and the portraits on occupied seats stayed protected. The new rule check failed at `3196785` and passed with the swap. It also verifies the displaced portrait on a different affiliation after reload.

In a private room, Nina took Walter. Clare and Martin immediately saw Walter assigned to Nina. Grant moved to the unclaimed spare. All three people signed their own booklets. I delayed the outgoing guest signature at the local WebRTC send boundary, changed the spare to Aviator on the host, and released the guest’s original message. The host refused the signature. The guest checked the updated outfit and signed again. Everyone saw four signatures. Only after the three votes did the next draw appear.

Repeated with the host at 1440 and guests at 1728. Martin chose Aviator. The wardrobe and the open passport showed **Fitted by Martin**. Clare removed it while a guest signature was held. The old signature was refused, the credit changed to Clare, and the guest could inspect and sign. The review hid the fitting credit. The room keeps it until all signatures are filed. Both rounds fit their viewports. Only the transport delay was simulated. Table protocol 10 carries the signing photo and in-room fitting credit. Neither becomes part of the recorded command.

In August the untouched spare with Walter suggested Nikolai Petrov at both sizes. These suggested names apply when starting a draft. Entered names and historical signatures stay intact. The CLI verified 22 commands across four fresh filings, 45 across nine earlier four-signature recordings and 27 across nine automatic filings. All 27 explicitly signed portraits in that last group remained fixed. The nine unchosen spare portraits retained their [first-choice privilege](../wardrobe.md).

## Filing on the last seated signature

The owner asked why a two-player table had to create reserve characters before play. The stage from `379ccd1` is retired. The last seated signature now files all four passports and the story continues. Each spare takes a suggested name and a remaining occupation, with its portrait still unchosen. See [seated signatures](../design/directives/002-operatives.md#seated-signatures).

- On one screen at 1440×932, staged a two-seat January. The office listed Agent 1 and Agent 2 only. Agent 2's signature went straight to the next Legacy card, which read normally.
- In a private room with the host at 1728×1117 and a guest at 1440×932, skipped training and started January. Both saw only Rae and Kim. The host signed first. The guest's signature sent both screens to the next Legacy card.
- Resumed a two-seat save made by the previous build after one spare had been signed. It showed the three signed pages with **File passports**. Filing gave the last spare a suggested page and reached the same card.
- Replayed two-seat recordings for January, April and August from each period: automatic filing with the original names, signed spares with a filing vote, and the current rule. All nine reproduced their saves, including the two different August names for the last spare.
