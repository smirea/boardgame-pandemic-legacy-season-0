# Player draws, Threats and cleanup · December 12, 2026

**Campaign spoilers. Staged evidence at `6b8d329` for E08, E10, E11, C09, V01 and V03.** All starts were disposable. The table runs used the built game on this worktree. None came from the group's campaign.

## Findings for the lead

1. **Escalation reaches Player discard before resolution.** In the 1728 `xChoice` case below, turn Asia, then Escalation. Before pressing Advance threat marker, open Decks → Player discard · 2. The file already holds Escalation and Asia. The [rulebook](../game/rules/rulebook.md#escalation-cards) says to discard Escalations after resolving them. [Pair resolution](../../packages/game/src/flow.ts#L960) pushes them straight into discard, including both copies in `XX`. The actual steps still ran in order. I found no extra payment or replacement draw. Keeping pending cards out of the displayed discard would preserve the physical order. Changing recorded state needs a compatibility check.
2. **Get treatment exposes internal IDs.** At 1440 in `sym`, drive to contaminated Toronto, return to Washington and open Get treatment. Both choices use strings like `symptom-25-mild-paralysis` and the confirmation repeats the ID. [The option label](../../packages/game/src/options.ts#L1361) can use the card's name while keeping the ID for the command. The return worked.
3. **Inspection loses the distinction between two Toronto cards in accessible names.** After the Toronto Infection draw in `chainDry`, the exposed pile button said “Threat discard · Toronto”, just as it did for the ordinary Toronto card at the start. In `cleanup` the end pile said “Game end area · Khartoum” for an Infection. [Pile names](../../apps/ui/src/lib/scene/TableCards.svelte#L97) use the title alone. The full file identifies the type. Also, [Field supplies](../../apps/ui/src/lib/game/GameTable.svelte#L572) read “1 player cards” in `cleanup`.
4. **The mission report describes a transfer before it happens.** In `close` below the [report](../../apps/ui/src/lib/resolution/MissionReport.svelte#L71) said one card had moved to Threat discard. The two cards were still in Game End in the saved state and on the table at the goggles choice. Step 4 moved Atlanta after that choice. Future tense in the report would match the sequence.

## Evidence boundary and reproduction

I ran `bun run build`, `bun run start` and the repo's [BrowserHarness](../../scripts/interaction-harness.ts) against this server's `/debug/table`. I used Backup → Resume, clicked exposed production controls, read the table, files and action log and captured the resulting save via the [isolated session](../../apps/ui/src/routes/debug/table/+page.svelte). Both laptop sizes had zero document scroll on the inspected screens. The harness reported no browser errors.

| Recording groups | Saves | Verified commands |
| --- | ---: | ---: |
| Split pairs, with save restoration | 24 | 48 |
| Combined command compatibility | 24 | 24 |
| One bottom face per City | 48 | 48 |
| Additional engine cases | 39 | 112 |
| Built Table & Turns | 20 | 82 |
| **Total** | **155** | **314** |

I ran [`./scripts/recording-coverage.ts --json <save>`](../../scripts/recording-coverage.ts) separately per fork. All 155 embedded end saves matched. I checked [every frame](../../packages/game/src/record.ts) with `violations` and found no violations. Starts in progress and unfinished attempts are expected. Prefix saves, canceled input, refused commands and presentation gestures are excluded. The cases deliberately repeat some effects across layers.

- Accepted commands comprised 129 `DRAW_PLAYER_CARDS`, 78 `DRAW_THREAT`, 80 `DECIDE`, ten `ACTION`, seven `CONTINUE`, four `FINISH_UPKEEP`, three `PLAY`, two `BEGIN_TURN` and one `START_GAME`. Decisions comprised 67 Escalation steps, six goggles choices, two cover discards, two safehouse removals and one each for Forecast, hand limit and Door 14.
- The CLI reported 34 different cue kinds, including 67 `incident`, nine `outbreak`, six `city-exposed`, four `city-quarantined`, six `city-contaminated` and 15 `pursuit-spread`. One empty-deck command accounts for 78 Threat commands producing 77 `threat-drawn` cues. These counts establish engine output. The table observations below establish visible behavior only where described.

**Recipe.** Use [`table()`](../../apps/ui/src/routes/debug/events/fixture.ts) (October, four seats, seed 42, Agent 2 active) and clone before changing anything. Keep Actions or use `stagePhase` with `playing.draw` or `playing.threat` (two left, zero drawn). Swap Player cards into the first slots, using `removePlayerDeckCard` for removals. Move named Threat cards from deck or discard to the indicated end, reset `threatStrataSizes` to one unknown pile of the remaining length or `[]` when empty, and balance all board changes against supplies. Bottom sequences below list the first card taken first. To exhaust agents or cubes, fill cities in pack order up to three, skipping the named destination. Import `toSave(world)` for the table. For command runs use `createRecording`, `step` and `recordGameStep`, then attach the record to the final save. No fixture or recording is installed by this audit.

## First and second card

The [printed pair](../game/rules/rulebook.md#4-draw-2-player-cards) is revealed separately, then resolved together. Each cell below ran with `reveal: 1`, JSON round trip through `toSave` and `parseSave`, then `reveal: 2`. Each also ran from the same start with one [older command](../../packages/game/src/engine.ts#L910) omitting `reveal`. These are newly generated compatibility recordings.

| First ↓ / second → | C · City | E · Event | S · Satellite | X · Escalation | R · Relapse |
| --- | --- | --- | --- | --- | --- |
| C | CC | CE | CS | CX | CR |
| E | EC | EE | ES | EX | ER |
| S | SC | SE | SS | SX | SR |
| X | XC | XE | XS | XX | XR |
| R | RC | RE | RS | RX | Only one copy |

- C is Khartoum, E Scramble Teams, S Asia and X Escalation 1. Repeat with Cairo, Airlift, North America or Escalation 2 respectively. For SS and XX discard the rest of pile one and move the second copy to the front of pile two. For R register `relapse-09-11`, set `relapseInDeck`, insert it into pile one and increase that pile's size. Give seats 1–4 respectively 1, 2, 0 and 0 Chronic Infection stickers.
- The first reveal held one card apart, with two cards still in hand, no launches and all 12 Symptoms in supply. A repeated first reveal was rejected after restore and a repeated second reveal was rejected after the pair. Separate probes refused starting with reveal two, changing the drawing player or drawing a Threat mid-pair.
- The two formats agreed across all 24 cases on remaining deck count, active hand by card name or ID, Player discard, launched regions, remaining Symptoms, phase and top decision. Log lengths and generated Symptom IDs differ. Each C or E added one card. Each S launched once. [Rule W](../game/rules/rulebook.md#satellite-cards-w) preceded the first increase in either order. Each X contributed one pending Escalation. Each [R](../game/records/legacy/09-11.md) drew six Symptoms across two hands. The nine pairs containing X stopped at Increase for this comparison.

## Built table · gestures and results

Counts include only the commands in each table recording. At 1728 I also imported the combined CE result. The log grouped Khartoum and Scramble Teams in one draw and two Threats were due. After review I imported that same save into isolated `/debug/campaign` via Continue → Import a backup → One screen. Save and leave → Replays → October opened at 0/1 with 60 Player cards. Step forward reached 1/1 with 58 cards, both faces in Agent 2's hand and one log entry. Step back restored 60 and Play reached the same two-Threat prompt. Playback added no commands.

| Width · case · steps | Staging and interaction | Result |
| --- | --- | --- |
| 1440 · XS · 8 | Put a checkpoint between London and Madrid, Allied 1 in New York and Soviet 1 in Paris. Turn Escalation, checkpoint, restage Prologue and restore. Reload the page and import the first-reveal save. Turn Asia, advance, draw bottom, Intensify, spread, then draw twice. | Both restorations offered the second draw. Deck 60 → 59 → 58. Washington gained three agents, 27 discards returned on top. The log named both blocks. Only Paris gained Pursuit, through an inactive team. Clicking the Threat pile then the remaining draw control gave Baghdad and Novosibirsk Infections one cube each. Agent 3 began turn two. |
| 1440 · wave · 2 | Atlanta and New York at three agents, Toronto at zero. One Incident each in New York and Toronto. Add Toronto safehouse. Turn Atlanta over [Bogotá](../game/records/threat/bogota.md), [Paris](../game/records/threat/paris.md), [Peking](../game/records/threat/peking.md). Inspect log, choose Washington and confirm. | The log showed Atlanta, then Atlanta + New York twice. Five new tokens, three bottom cards in Game End. Toronto gained two agents. The next Incident or Outbreak warning appeared. Washington said it returns next setup. Toronto kept its house. |
| 1440 · recognize · 2 | Atlanta at three, [New York](../game/records/threat/new-york.md) underneath. Seat 1 in Toronto, 2 in Washington, 3 in Lima, 4 in Paris, all scratch counts zero. | Both regions lost cover. I scratched and confirmed 1's clear mark and 3's discard, then discarded Pyongyang from 3. The safehouse and outside region were spared. |
| 1440 · teams · 1 | Atlanta at three, [Washington](../game/records/threat/washington.md) underneath. Allied 1 in London, Neutral 1 in Lima and Allied 2 in a Toronto safehouse. Surveillance 2, 0, 2. Add Pursuit to Washington. | Log showed London → Washington. Only Allied 1 shifted and cleared Washington's token by [Rule K](../game/rules/rulebook.md#removing-pursuit-tokens-k). London retained its token. |
| 1440 · sym · 3 | Add Contamination to Toronto with its three cubes. Drive there and back, then [Get treatment](../game/rules/rulebook.md#get-treatment-o). | Preview predicted two Symptoms under [H](../game/rules/rulebook.md#disease-cubes-h) and [J](../game/rules/rulebook.md#contamination-stickers-j). Mild Paralysis returned to supply. Difficulty Breathing stayed. One action remained. |
| 1440 · qdeck · 1 | Substitute [Operations 83](../game/records/operations/i07.md) for the first October objective via [Debrief 220](../game/records/debrief/220.md)'s replay template. Put two Allied teams in Toronto and move `inf-toronto-17` to the top. Acquire targets → spend one. | [124](../game/records/debrief/124.md) opened. Infection and exposure disappeared. The three cubes and ordinary Toronto Threat remained. |
| 1728 · CC · 2 | Turn Khartoum and open Decks before Cairo. | First draw named Khartoum. At 59 remaining the panel showed 30 turns and 9% each for Escalation and Satellite (one each in 11). Four cards in hand after Cairo. |
| 1728 · SS · 2 | Turn Asia then North America. Open the action log. | First draw held Asia alone. Two separate launches in draw order, supply 5 → 3. |
| 1728 · overflow · 7 | RX with Kiev and Cairo moved into Agent 2's hand. Finish all four Escalation steps. Open List discards and confirm Kiev. | Relapse added two Symptoms to Agent 1 and four to Agent 2. The 8/7 choice waited until after Pursuit. Only the four Cities were offered. |
| 1728 · two · 11 | XX with Counter-Intelligence from discarded pile one given to Agent 1 and Allied 1 in Washington. Use the holder prompt on Washington before the first Intensify. Do all four steps twice. | First shuffle fell 27 → 26. Washington went to Game End. London spread to Madrid, New York and Paris. Peking went back alone on top. Washington blocked the next spread, Prague failed the objective. [172](../game/records/debrief/172.md) cleared Pursuit. Continue returned to two Threats due. |
| 1728 · xChoice · 7 | SX, Washington at three agents, extra safehouse in Toronto. Bottom Washington then Peking. Inspect Player discard, advance and draw bottom. Choose Toronto and confirm. | Washington triggered an Incident. Peking entered Game End. Only after removing Toronto did Intensify offer 27 cards. Spread finished with 64 Threats. Decks showed 7% Incident risk in London and a Los Angeles ↔ Mexico City Outbreak risk behind inspection. |
| 1728 · chainDry · 1 | Put three cubes in Washington. Top Toronto Infection then Khartoum Infection. Draw once. | Mission stopped at 0/3. It named New York, Washington and the empty cube supply. Inspect board → log showed Toronto, then chain outbreak in Washington. |
| 1728 · chainFull · 2 | Same, first returning Los Angeles's three cubes to supply. Inspect log after Toronto, then draw Khartoum. | Toronto and Washington each broke out once. Atlanta and New York gained two cubes each, San Francisco one. No new exposure. Khartoum gained one on the next draw. One cube remained. Turn passed. |
| 1728 · last · 1 | Keep only Khartoum from CC. | End mission appeared. It ended 0/3 with no reveal and one card left. |
| 1728 · cleanup · 1 | Fork `cleanup10` below after command two without replaying the reading. Inspect Decks → Game end area. Decline goggles, confirm, save and resume, review budget and inspect again. | The file identified Infection Khartoum and Threat Atlanta. During the debrief pause inspection still showed two. At Upgrades the area was empty, Threat discard had risen 25 → 26 and the log distinguished the returned Threat from the retained Infection. |

### Added after independent review

For the two high-level runs use SX, set both `threatLevelIndex` and `stats.escalations` to the starting index and give Agent 3 three clear first pips with zero scratches. These starts isolate the [track](../game/rules/rulebook.md#5-draw-threat-cards) from deck construction. I launched Asia, advanced the marker, drew Washington from the bottom, intensified and spread Pursuit. After turning each Threat separately I pressed Begin turn and stopped at the first physical scratch. [Surveillance](../game/rules/rulebook.md#1-check-surveillance) risk was visible before that press. Loss counts come from the recorded cover entries.

| Width · case · steps | Interaction and evidence |
| --- | --- |
| 1440 · level3 · 10 | Start at index 2 with Agent 3 in Bangkok at one surveillance. The prompt offered three draws. Baghdad and Novosibirsk each took a cube and Toronto broke out. Bangkok showed two cover at risk and `BEGIN_TURN` recorded two losses. |
| 1728 · level4 · 11 | Start at index 4 with Agent 3 in Hanoi at three surveillance. After those same three Infections, Pyongyang used the last cube. A warning said placing another ends the mission. Hanoi showed three at risk and recorded three losses despite the Satellite. |
| 1728 · september · 2 | September PEARL, four seats, seed 42. Keep the first Player card only, end the mission and begin debrief. After [178](../game/records/debrief/178.md) press the intensity 3 sticker for Mexico City, Los Angeles and Toronto in turn. Before drawing the Legacy card, Inspect board → Decks → Game end area showed the three named Infections. The recorded engine had already retained all three for the future. |
| 1728 · close · 7 | Start from `cleanup10` before the draw, giving Agent 2 Mild Paralysis. End mission, begin debrief and advance 217, 128 and 172. The report showed +1 surveillance in Atlanta and contamination in Toronto and Washington. Draw 10-06, open pocket 27, file the contents and decline goggles. Review the budget, finish upgrades and confirm without spending. Four `FINISH_UPKEEP` commands closed the board and returned to October attempt two. |
| 1728 · fresh · 1 | At that same lobby choose Replay October. The new [post-cleanup](../game/rules/rulebook.md#6-clean-up) recording starts with `START_GAME`. At Briefing complete the saved state had all 12 Symptoms back, including Mild Paralysis. Both Outbreak cities were clear of tokens and still contaminated. Atlanta kept its surveillance increase. |

## Command evidence beyond the table

### All 48 [printed Threat faces](../game/records/threat/)

For each `pack.cities` ID, I compared the title and effect text with its record and used `threat-<id>` as the next bottom card. I drew Atlanta as the fourth agent, except for Atlanta's own face, when I drew London. Every [Incident](../game/rules/rulebook.md#incidents) logged the correct trigger, bottom ID, title and effect. Every bottom card went to Game End. These 48 one-command starts used the following targets.

| Effect ID | Faces | Forced target and observed effect |
| --- | ---: | --- |
| `sleeper-cells` | 30 | First other city in the printed region with one staged Incident and zero agents gained one. In the five North America cases Atlanta triggered again. Havana followed from the bottom. |
| `safehouse-compromised` | 6 | One house in the target region, Washington for North America and the first other regional city elsewhere. All six removed it. |
| `recognized` | 6 | Put seats 1 and 2 in the first non-trigger city outside Washington in each respective region. Stage a clear first pip. Two scratches per card. |
| `teams-compromised` | 6 | Allied 1 in Paris with surveillance one went directly to Washington every time. |

### Additional 39 recordings

Numbers in parentheses give the length of **each** recording. For Escalation, use SX with the ordinary bottom Washington unless specified. A full sequence is two draw commands followed by Increase, Add Agents, Intensify and Pursuit. For Incident cases use three agents in Atlanta and turn Atlanta unless specified.

| Cases | Evidence and boundaries |
| --- | --- |
| `short0` (1), `short2` (2), `monitored` (2) | With zero Player cards the first command ended play. With just CC both were taken. Give Agent 2 Monitored Neutral and use Khartoum + Santiago. The matching pair scratched one discard pip and stopped at the discard choice. |
| `cap` (2), `noChronic` (2), `allSymptoms` (2), `symEmpty` (6) | ES launched Asia. Separate calls to `effectiveSurveillance` before and after launch measured Hanoi 3 → 3 and Bangkok 1 → 2. See the recorded start-of-turn consequences above. RC with no chronic stickers paid nothing. RS with 1, 2, 2, 1 stickers gave out all 12 Symptoms via [giveSymptomCard](../../packages/game/src/helpers.ts#L459) in supply order. RX with seats 3 and 4 already holding five Symptoms each gave Agent 1 the last two and Agent 2 none. Play continued. [H leaves exhaustion unresolved](../game/rules/rulebook.md#disease-cubes-h). |
| `overflow` (6), `sym` (3) | Repeated the corresponding table setups. Stopped at the post-Pursuit [hand limit](../game/rules/rulebook.md#hand-limit) in the first and completed the treatment return in the second. |
| `order` (9) | Give Agent 2 Forecast and Counter-Intelligence from the deck. Reverse six before XS. Counter-Intelligence was refused between reveals and before Add Agents. Remove Washington before Intensify. The 26-card shuffled pile sat above Riyadh, Santiago, Pyongyang, Hanoi, Warsaw and Atlanta in six known single positions, then 32 unknown cards. This follows [007](../design/directives/007-rebuild.md#table-knowledge-and-covering-a-seat). |
| `partial` (6), `xChoice` (4), `xInf` (6), `xEmpty` (6), `xAgents` (4) | With two agents already in Washington and Havana underneath, one agent and one Incident were added. At three with Peking underneath and a Toronto house, removal was pending above Intensify. Existing-agent handling is an [open printed edge case](../game/rules/rulebook.md#escalation-cards). A bottom Toronto Infection caused an Outbreak. Moving the entire deck into discard skipped the bottom draw and shuffled all 65. No agents left ended play at Washington before Intensify. |
| `pursuitBypass` (6), `pursuitEmpty` (6), `xNoPursuit` (5) | Use the XS blocks plus a Paris lead. Paris still reached Madrid. New York stayed blocked. East Berlin, Madrid, Prague and Rome each received one token. Debrief 172 cleared six Pursuit tokens and the London–Madrid checkpoint, restoring both supplies to 12. Separately place the other 11 leads in the first non-Soviet cities excluding London. Needing one more failed the objective and play continued. With the objective already failed and London cleared, Intensify led straight to Threats. |
| `lonepeking`, `lonehavana`, `loneinf-khartoum-1` (1 each) | Washington alone was removed, no Asian house meant no removal, and a bottom Infection went to Game End with no Incident text effect or cube. The last behavior is an engine interpretation. [Rule Y](../game/rules/rulebook.md#drawing-infection-cards-y) broadly says to add a cube when drawing an Infection, while the Incident instruction calls for the bottom card's Incident effect. |
| `localSafe` (1), `local` (2) | Move seats 1 and 3 to Atlanta with Peking underneath. A house protected both before the removal choice. Without it, Agent 1 discarded Atlanta and both lost one cover. |
| `agents`, `tokens`, `sleeperEmpty` (1 each), `empty` (2) | [Game end](../game/rules/rulebook.md#game-end) occurred on the first missing agent in empty Atlanta, on the missing Incident with all seven tokens in Lima, and in New York when Bogotá targeted its existing Incident without a spare agent. Leaving only Atlanta in the deck gave a token but no bottom effect. The second empty draw passed the turn. No printed empty-Threat-deck ruling established here. |
| `both` (2), `outTokens`, `outCubes`, `chainTokens` (1 each) | Khartoum Infection then ordinary Khartoum added one cube then one agent. Three Toronto Infection forks stopped respectively at Toronto with all seven tokens in Lima, at Atlanta needing the first spreading cube, and in Washington with three cubes there and six tokens in Lima. [Z](../game/rules/rulebook.md#chain-reaction-outbreaks-z) prevents repeat outbreaks on the same card. AA does not settle whether spread finishes when a token is missing. |
| `feb` (3) | February play, four seats, seed 42, one Player card left. End mission, Continue, open Door 14's briefcase. [169](../game/records/debrief/169.md) and [02-05](../game/records/legacy/02-05.md) exposed Khartoum, Johannesburg and Cairo at zero intensity. All three City cards went to Player discard. Three Infections entered Game End then remained in campaign inventory at upkeep. |
| `qdeck`, `qdiscard`, `qend` (1 each) | Repeat the 83 setup with Toronto Infection in deck, discard and Game End respectively. Each acquisition reduced campaign Infections 17 → 16 and cleared the matching card and sticker. One Allied team alone was refused in a separate probe. |
| `cleanup0`, `cleanup1`, `cleanup10`, `already` (3 each) | Keep one Player card from CC. Move Atlanta Threat and Khartoum Infection to Game End. Put two Incidents each in Atlanta (surveillance zero) and London (three), two Outbreaks in Toronto and one in Washington. End mission, Continue, issue goggles to black Allied. [Check cities](../game/rules/rulebook.md#2-check-cities) raised only Atlanta by one. With 0, 1 and 10 [BB](../game/rules/rulebook.md#contamination-bb) stickers left, the game marked neither, Toronto alone, then both once. An already contaminated Washington took no second sticker. [Step 4](../game/rules/rulebook.md#4-check-game-end-area) returned Atlanta only and retained Khartoum for future games. |

## Refusals and review

I repeated these [host refusal checks](../../packages/game/src/engine.ts#L338) after review. They are direct `reject(world, command)` results outside the accepted command totals.

| Setup and attempt | Response |
| --- | --- |
| CC before either card, Agent 2 requests reveal 2 | This card has already turned |
| CC after reveal 1, Agent 1 requests reveal 2 | Only the active player may draw Player cards |
| Same position, Agent 2 requests a Threat | Not in Draw Threat Cards step |
| `order`, Agent 2 plays Counter-Intelligence on Washington after the first reveal | Finish revealing the pair first |
| Same play after the second reveal and again after Increase | Wait for the Intensify step |
| Same play after Add Agents | Allowed |
| `qdeck`, remove Allied 2 from Toronto and try to acquire there | Need 2 active Allied teams in Toronto |

Neon XHigh independently replayed the first 150 saves at `2f15766` (283 commands), checked the faces, pairs, refusal probes and first three findings, and flagged missing evidence and an incorrect count. I corrected the Pursuit destinations and returns, added the five recordings above (31 commands), stepped Replay and rechecked the refusals. The reviewer did not drive the browser or review these additions.

## Remaining limits

The six root checks passed, including 154 logic tests. This audit did not change the engine or tests. The [Event audit](event-check.md) separately covers shared interruption. This pass directly exercised intensities zero (engine) and three (table). The earlier [exposure rehearsal](exposure-check.md#integrated-sequence) covers the physical handling of all four intensities, including one and two. I did not use a live room, prove these distributions reachable in an earned campaign, inspect Rule B setup order, replay a historical binary, deal Relapse at setup, verify all possible Symptom returns or certify all motion, sound, odds or spectator disclosure. The 83 substitution tests the objective in isolation. The 48-face sweep checks the archive transcriptions and engine, with representative physical interactions above. The lead owns integration and checklist decisions.

## Incident draws and pile names after June

On a copy of June before command 127, I reproduced the conflict between Buenos Aires showing Recognized and the action log correctly applying Warsaw. The top draw now covers its unused Incident text with the actual draw result during the flight. The bottom card names the triggering city and stays face-up longer. Full prints remain available on the piles. The cue carries the public city list for simultaneous Incidents so all corresponding tokens land before that one bottom card.

In built Table and isolated Continue, 1440×932 and 1728×1117, I saw Buenos Aires trigger the fourth-agent warning, then Warsaw receive the Incident label. Checked normal and reduced motion. With two Pacific Rim cities at three agents and an existing Incident in each, Warsaw caused a single Washington draw marked for both. Swapping the bottom card to the Johannesburg Infection produced no Incident effect. Moving that Infection to the top put it in Threat discard. The buttons uniquely distinguished Infection and City on both piles. The same-size June Escalation checks showed the move to another two-draw space and Lima’s agent step. Field supplies with one Player card used the singular. No document overflow. These cases do not verify Escalation discard timing or clean-up transfers.

### Lead recheck after `295c496`

[Opening setup](spring-check.md#lead-recheck-after-295c496--opening-threats) now finishes the card movements before funding. On the built Table at both laptop sizes, drawing Atlanta with no agents left moved the card to Threat discard before the result appeared. Ending with only one Player card left went straight to the result without a spurious draw. The October objective stack still required a second Enter after cancellation and continued to the budget once. All were isolated imports.

## Escalations through the last step

Lead recheck after `9b0e3dc`. [Step 4](../game/rules/rulebook.md#4-draw-2-player-cards) puts both cards into Player discard after both resolutions. The built Table at 1728×1117 and 1440×932 previously showed Player discard · Escalation before Increase in the SX case. On the corrected build the same pair left Asia on Player discard. Escalation waited faceup in the draw area. An interrupted SX with Washington at three agents and Peking underneath resumed the choice between Washington and Toronto. Removing Toronto returned to Intensify. Escalation stayed faceup through that choice and reached discard after Pursuit.

In XX, resumed after the first draw. The second reveal left two cards faceup. After Increase, Add Agents, Intensify and Pursuit, Decks showed 11 discarded and two faceup, with the prompt now on 2 of 2. The second Pursuit led to Debrief 172. After the reading, the two Escalations moved into the discard in order. No viewport scroll.

For the reordered Threats case give Agent 1 Forecast and Counter-Intelligence before SX. At each size, reversed the top six with the arrow keys, drew Asia and Escalation separately, drew Washington from the bottom and interrupted Intensify to send Washington to Game End. Asia, Counter-Intelligence, then Escalation topped Player discard in that order. The matching recording shows the 26 shuffled cards above Riyadh, Santiago, Pyongyang, Hanoi, Warsaw and Atlanta in that exact order. The discard was empty and 64 Threats remained.

- Verified the 24 pairings with separate and combined draws on each side of the rules change. Ran the recording CLI separately for each fork. All 96 histories and 304 commands matched. Resumed each of the 304 checkpoints, appended any remaining commands and replayed through the final state. Pre-change pairs already in discard stayed there. When resuming after a first reveal, the new second draw uses the current rule.
- Six further recordings covered 35 commands across Forecast, the safehouse interruption, empty and single-card Threat decks, immediate loss and October's end area. The exhausted agent supply stopped Add Agents before the discard. The rule test checks both cards remain out through both three-step sequences in the Prologue.
- In the October report one card was due back and one Infection card was kept for later. Inspection showed two Game End cards and 25 Threat discards until pocket 27 and the goggles decision. Budget showed zero and 26. On this build, inspecting at the intervening Debrief complete prompt still showed the earlier piles. Track this handoff separately.

### Game End before the budget vote

Fixed after `ea289a3`. At both laptop sizes on the built October Table, declined the goggles and confirmed. Atlanta moved to Threat discard. The Khartoum Infection card lifted from Game End, showed “Keep for future games” and returned to the reserve. Only then did Debrief complete open. Pressing Escape before the vote and inspecting Decks now showed 26 Threat discards and zero Game End cards. The [calendar and grade](sound-check.md#evaluation-and-month-handoff) were checked through the budget as well.

## Inspecting Pursuit · December 12

After `390aba1` I used a copy of the July start in Table and in a separate saved campaign. At 1440×932 and 1728×1117, keyboard focus explained clearing a token with a matching team and spreading one step at Escalation. Enter showed the Allied team needed in Los Angeles, both ways the objective could fail and four tokens needed from eleven. Show on map marked the city. No hidden draws entered the calculation.

For six independent May rehearsals I staged the final Pursuit decision, cleared other teams, then checked the forecast against the resolved log. The CLI verified all six commands, end states and recordings.

| Staged board | Preview and result |
| --- | --- |
| Paris alone | Five placements including East Berlin and Prague. Failed and read 202. |
| Paris, Checkpoints to East Berlin and Prague, active team in London | Two placements in Madrid and Rome. Objective stayed active. |
| Paris and London, Paris–Madrid blocked, active team in New York | Four placements. Madrid received one token via London. East Berlin and Prague caused failure. |
| Same Paris defenses as the second case plus Allied teams in Rome and Madrid | One placement. An Allied team in neutral Madrid could not block it. |
| Replace the Madrid team with Neutral | All routes blocked, no placements. |
| Twelve tokens out including Paris, London and Rome | Ten needed, none in supply. Failed and read 202. |

In the built Table at both sizes I opened the objective, compared the warnings with the order, then resolved the five, two, zero and short-supply cases. I also imported the two failure setups on the Home screen and played them through to the voice controls. The twelve-city sheet fit without document scroll. The next spread can still change when a team moves or a Checkpoint changes. These were isolated copies and staged Escalations.

## Short Symptom reserve

After `5f10f34`, October, four players, seed 42. Gave the other three players Symptoms in rotation until zero, one or two remained. The second agent had Symptomatic and drove from Washington to contaminated Toronto with three cubes and one agent. Rehearsed both laptop sizes with production controls.

| Cards left | Before leaving | On arrival |
| --- | --- | --- |
| 0 | No new Symptoms promised. No new restriction. | No gain. Neutralize worked immediately in Table. |
| 1 | One Symptom, no new restriction. | One gained. Neutralize available. |
| 2 | Two Symptoms and No Neutralize. | Two gained. Neutralize blocked until treatment. |

The three single-command recordings replayed. The change makes the preview respect the number of physical cards actually left. It leaves the existing exhaustion behavior in place. The late empty supply was staged.

### Returning the Threat pile in August

On `ed76b15` I could see 49 on the menu and 40 on the pile for about half a second at both laptop sizes on the August Intensify before the last round. The Escalation left first. Both counts converged even without drawing again.

Repeated after the transfer change in built Table and on one-screen imports at 1440×932 and 1728×1117. Sampled the pile’s accessible count, menu text, moving card and top of each discard each frame. The nine cards topped by East Berlin left the discard while both counts remained at 40. When they landed, both reached 49 together. Then Escalation 3 landed on the player discard. Drawing the next Threat reduced both to 48 as the São Paulo Infection card lifted. On a second run I clicked Draw before the pile landed. The same three movements finished in order at both sizes. The staged double Escalation’s last Intensify also returned Peking before the required Pursuit step, leaving both Escalations face up.

I could not reproduce a blank history in the first draw of turn 14. Three entries stayed on the table in both builds and sizes. Morgan’s Lima draw remained visible while Osaka turned and Khartoum left the bottom. The new Incident led the log once Khartoum landed. The isolated copies do not measure delays in the original peer session.
