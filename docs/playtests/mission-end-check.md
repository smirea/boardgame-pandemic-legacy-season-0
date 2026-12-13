# The last decision before debrief

**Campaign spoilers · 12 December 2026 · H05, H08, E10–12, V04, partial.** On `mission-ending-playtests` from committed `master` at `3193b9d8`. I played 31 endings and two controls in the built app. All six [printed conditions](../game/rules/rulebook.md#game-end) stopped play. **A later shortage can erase cover losses from earlier Incidents on the same draw.** This happened with an ordinary January deal.

## Two ways to reproduce the missing scratches

**January without editing the board.** Start [four seats, seed 42](../../packages/game/src/scenarios.ts), begin January and follow [advanceThroughMonth](../../packages/game/src/scenarios.ts#L80) until just before Agent 4 would end actions on turn 6. Import there on One screen at 1440×932. Drive from Washington through New York, Madrid and São Paulo to Lagos. End actions, draw Baghdad and Escalation 2, advance, draw Washington from the bottom, Intensify and draw Riyadh.

Riyadh took an Incident. Rome and Santiago each triggered another one in Lagos. Cairo then sent the wave to London and Moscow. London took the last token. The sheet named Moscow, counted seven Incidents and showed 0/2. D131 and D195 led to Failing and funding 5 → 7. Lagos went from one to three Incidents without a safehouse. Agent 4 stayed there. Dr. Hayes's white Allied page stayed at **zero scratches** through the tally. Neither of the first two marks, empty then liability, appeared. There was no cover entry in the 12-command backup.

**October with a one-token control.** Clone [table()](../../apps/ui/src/routes/debug/events/fixture.ts), four seats, seed 42. Use `stagePhase(world, "playing.threat")` with two left and zero drawn. Keep Agent 2 active and move that pawn from Washington to Atlanta without a safehouse. Keep the green Allied page, three scratches, San Francisco and Warsaw.

1. Raise Atlanta and New York from zero to three agents each. Deduct six from supply, 18 → 12. Toronto keeps one agent and three cubes. Put one Incident each in New York, Toronto and Lima, reducing the shared supply 7 → 4. Leave the other locations, stats and hands alone.
2. Keep Atlanta first, remove Paris from Threat discard and move Bogotá and Peking within the deck. Append the last three in array order Peking, Paris, Bogotá. Set `threatStrataSizes = [40]`. Turn Atlanta once in Table & Turns at 1440.
3. Bogotá went to Game End for Atlanta, then Paris for Atlanta and New York together. The third wave placed one more in Atlanta and stopped in New York, before Peking. Four new Incidents, Atlanta at three, New York at two, Toronto at three **agents**. Begin debrief opened D217 without a scratch. The saved green page still had three.
4. On a fresh copy omit Lima's Incident and leave five tokens available. On One screen at 1728, the same draw placed both final tokens, took Peking and removed Washington's safehouse. **Zero tokens left did not end play.** The booklet opened at mark 4. Enter twice, then Discard · Continue, reached Agent 2's discard choice with one Threat still due. The backup held a discard decision and two further scratches. Marks 4–6 are discard, empty and liability. This fixture pauses for a choice and cannot burn on those marks.

[Incidents](../game/rules/rulebook.md#incidents) charge cover in the affected city before drawing the bottom card. [The wave](../../packages/game/src/flow.ts#L116) queues these losses. [The terminal interrupt](../../packages/game/src/engine.ts#L1004) replaces the stack before the queued losses run. Even if the last incomplete wave is disputed, the earlier completed waves already incurred their costs. Both recipes describe the tested revision.

## Reproduction and evidence boundary

Built with `bun run build` and served with `API_PORT=51483 bun run start`. Used two disposable Chrome profiles with the repo's [interaction harness](../../scripts/interaction-harness.ts), 1440×932 with ordinary motion and 1728×1117 with reduced motion. Widths below identify those profiles. Used only local synthetic campaigns. No earned saves. I supplied the initial state, then used exposed controls or keys for the moves below, including **Begin debrief** on every ending. No staged result or direct call to an ending helper.

For each start use `toSave(world)` and attach `createRecording(structuredClone(save))` before importing. Table means full-view `/debug/table` with `__season0.loadSave` and `getSave`. One screen means Home → Continue → Import a backup → One screen, then Table menu → Download backup. The shared case used Host online. The recordings start at the stated positions. Earlier moves built those positions separately. See [prior outcomes](outcome-check.md), [draws](threat-check.md), [Illness](illness-check.md) and [December](ending-check.md) for adjacent cases.

## Endings from unedited positions

For the following One screen starts use `createSeatedCampaign(4, seed)`, p1 `BEGIN_JANUARY`, then `advanceThroughMonth` with Sabik declined, retaining the world **before** the indicated command. Keep the default decisions and pass actions. Use the same seed throughout each run. The January detour above branches from the same run before passing. Numbers in the last column identify debrief readings in the resulting transition. I stopped at the first reading or the tally. Later entries in that transition are from reconstruction.

| Month · attempt · turn | Seed · width · final input | Result and debrief |
| --- | --- | --- |
| January · 1 · 6 | 42 · 1728 · Draw threat, Riyadh | Same Moscow shortage without moving. Both objectives unresolved. Tab to Begin debrief, Enter, reload at 131, then 195 and Failing. Funding 5 → 7, retry. |
| January · 2 · 9 | 42 · 1728 · last Threat, Toronto | Missing agent, five Incidents. 131, 195, Failing, 7 → 9 and February. |
| March · 2 · 12 | 42 · 1728 · Draw bottom Threat | Santiago needed three agents with zero available. Escalation 3 stayed faceup. 161 then 225, with scratches pending before grading. |
| June · 2 · 11 | 42 · 1728 · last Threat, Buenos Aires Infection | Direct cube shortage with both supplies empty. 211 then 192, with a scratch pending. Europe quarantine and the replacement Asia bug were still unresolved at entry. |
| August · 2 · 11 | 3 · 1440 · Bombay Infection | Bombay, Bangkok and Delhi used the last three tokens. Calcutta needed a cube during Delhi's outbreak. Four Incidents, three outbreaks, one Threat unplayed. 185, 142, 173. |
| September · 2 · 5 | 4 · 1728 · Mexico City Infection | One token and four cubes available. Mexico City used the token. Havana needed another, with both supplies now empty. Five Incidents and two outbreaks total. 152, 145, 168. |
| December original · 1 · 7 | 42 · 1728 · Mexico City Infection | First spreading cube missing in Atlanta. Two outbreaks total. 196, 179, 117 and Failing, 9 → 10. No retry. |
| December original · 1 · 10 | 3 · 1728 · New York Infection | No Outbreak token in New York. Seven Incidents, no outbreaks and four cubes left. Capture already failed between two unresolved objectives. Only 196 and 117 entered this debrief. |

**Two people.** Repeat January turn 6 with two seats, seed 42. Ivy hosted at 1728 and took Agent 1. Max joined at 1440 and claimed Agent 2 with Ivy's approval. Ivy drew Riyadh. The guest reloaded during the transfers and returned directly to the Moscow sheet. Both showed Waiting. Ivy voted, Max reloaded again, and Ivy's check and Max's Waiting survived. Max agreed, advanced 131 with Enter, and Ivy advanced 195. Both saw the same six cards due back, three surveillance cities, 5 → 7 and one Failing result. The host download contained one draw and one Continue.

**Delayed discard.** [195](../game/records/debrief/195.md) explicitly moves the unknown card to Player discard. Reopen the four-seat January first tally in Table and inspect the board. It still shows Escalation on Player discard. The backup has Karachi on top. The [disclosed world](../../apps/ui/src/lib/session/presentation.ts#L493) still shows Escalation 2 at both readings and the tally. No early target disclosure observed. The lead owns cleanup after debrief.

## Controlled boundaries

Use four-seat seed 42 milestones, October unless specified. For a top or bottom move take the named card out of its prior pile first and reset Threat strata to one group of the new length. For a shortage move pieces from supply onto cities in pack order up to three per city, skipping the named destinations. Each Incident or Outbreak costs one from the same seven. These starts conserve pieces, but the placements, stats, deck order and prior history need not arise together in play.

| Width · route | Play | Observed stop |
| --- | --- | --- |
| 1440 · Table · Prologue | Put Soviet 1 in Novosibirsk and Soviet 2 in Prague. Acquire Sabik, spend one, advance 214, acquire the sample blind with 1/11 covered, spend one, advance 160. | Prague went to Agent 2. Mission accomplished 2/2, then Succeeding and the training notice. No redundant failure reading. |
| 1440 · Table · Prologue | Atlanta on top with three agents, seven Incidents in Lima. Draw threat. | No Incident token for Atlanta. 0/2, 166 then 150, Failing and the training notice. Both Prologue backups returned to lobby with one training result. |
| 1440 · One screen · December original / 1728 · One screen · sealed | Stage Draw. Use `removePlayerDeckCard` from the back into discard until one card or zero respectively. Press End mission. | Both said the pair could not be drawn. No partial reveal. Original kept Novosibirsk and opened 196. Sealed ran 196, 117, 129 to Failing, 9 → 10. The unknown Calcutta card stayed hidden. |
| 1440 · Table · Sleeper Cells | Atlanta on top at three, Bogotá underneath. Existing Incidents in New York and Toronto, both empty of agents. Leave zero in supply, skipping those two. Draw threat. | Atlanta still took a token. Bogotá then needed an agent in New York. No further wave. |
| 1728 · One screen · Followed | Agent 2 in empty Moscow with the existing Soviet liability. Bangkok empty on top, one agent left, one Threat left and one drawn. Draw. | Bangkok used the last agent. The log named Followed and the missing agent in Moscow. Turn 1 stayed with Agent 2. |
| 1440 · Table / 1728 · One screen · Infection | Draw Toronto Infection with its three cubes. Table has all seven tokens in Lima. For One screen give Washington three cubes from supply and put six or zero tokens in Lima. | Respectively no Outbreak token in Toronto, no token in Washington after Toronto, or no cube in New York during Washington's outbreak. The latter two counted one and two outbreaks. |

The October losses above and the Atlanta loss opened 217. The nonterminal Atlanta control reached the discard choice. The engine checks the resource it actually needs. At three agents or cubes, it checks for a token before spending another piece. During a chain, a missing token stops that outbreak before its spread. This records how [AA](../game/rules/rulebook.md#game-end) works here, including the printed ambiguity.

### Escalation and interrupted rewards

At 1440 in Table, stage `playing.draw` and swap Escalation 1 into second place behind Asia. Draw first, draw second, advance the marker and draw bottom. On a loss the bottom card reached Threat discard before the result. No Intensify or handoff followed that loss. Begin debrief opened 217 except on the resolved Pursuit.

- **Partial placement.** Leave two agents, skipping Washington. It received both and needed a third. Inspect board showed Asia on Player discard and Escalation faceup.
- **Last agent before an Incident.** Move Atlanta to the bottom with two agents, seven Incidents in Lima and one spare agent. Atlanta used it, then needed an Incident token. The report named the token.
- **Bottom Infection.** Move Toronto Infection from discard to the bottom, set Washington to three cubes, six Incidents in Lima. Toronto broke out and Washington lacked a token. This forces the bottom face to isolate the Infection branch. Opening Infections normally enter discard, so this is no proof of an opening bottom Infection.
- **Second Escalation.** Move Escalation 1 to the front, discard the rest of pile one with `removePlayerDeckCard` and swap Escalation 2 to the front of pile two. Leave four agents, skipping Washington and Peking. Washington used three. Intensify returned 27, Pursuit spread and the second Increase ran. Peking used one, then stopped. Inspection showed two Escalations faceup, Saigon atop Player discard and Peking atop Threat discard.
- **Last objective.** With normal supply, mark the first two October objectives completed and add Paris beside London, returning the Pursuit count to ten available. After Washington, Intensify and Spread pursuit, Prague failed the last objective. D172 came **before** the end sheet. It showed All objectives resolved, 2/3, the failed Pursuit and no unresolved row. Begin debrief went straight to Adequate at funding 10, November next. Escalation 1 was still in play in the backup.

At 1440 in One screen, repeat the two-agent Washington setup from Actions with Allied 1 and 2 in Johannesburg. Acquire the officer. Reload on 222, use Enter to assign one Action token to Agent 1 and confirm. End the three remaining actions and play the pair. Reload on the Washington report. Both times the officer was complete between two unresolved objectives. Only 217 and 172 followed. The Failing tally marked the officer as carrying over. The first attempt's postgame save had one token on Agent 1 and eleven available. One 222, one grant. The retry template in `campaign.replayObjectives` held active, completed, active in that order. I did not start the retry.

### Finishing the last objective

Three additional four-seat, seed 42 runs after review. Only the preceding objectives were staged complete. Both October wins left [the objective check](../../packages/game/src/flow.ts#L76) behind a decision. In the recorded intermediate frame all three objectives were complete, the outcome was still null and the decision was on top. Answering it opened Mission accomplished at 3/3. Begin debrief went directly to Succeeding, funding 10 → 9 and November next.

- **Officer last, One screen at 1728.** From October Actions complete the first and third objectives, clear the London lead, return its token and station Allied 1 and 2 in Johannesburg. Acquire the officer for one action and continue 222. Reload at Assign an action token. Choose → give to Agent 1 → confirm ended play with one token on Agent 1. No second payment or grant.
- **Team recall, Table at 1440.** Complete the first two October objectives. Move the London lead to Washington. Put Allied 1 in London at one surveillance. Give Atlanta three agents from supply. Stage two Threats left and zero drawn. Draw Atlanta with Washington already at the bottom. Teams Compromised recalled Allied 1 to Washington, clearing the last lead. After 101, choose Leave the rest face down on the PEARL board. One Threat remained undrawn. The tally named Atlanta for surveillance and one card due back.
- **Blind miss, One screen at 1728.** From January Actions complete Question Soviet Scientists and place Soviet 1 in Baghdad. Agent 3 saw one of eleven covered and a warning that a miss would fail Find Agent Sabik. Spend one action. Karachi went to Player discard. After 195 the sheet showed All objectives resolved, 1/2, with Sabik failed. Begin debrief went straight to Adequate, 5 → 6 and February next. No repeat of 195.

### Setup cannot exhaust normal stock

The [opening deck](../../packages/game/src/flow.ts#L469) supplies nine different Cities. Their [flips](../../packages/game/src/flow.ts#L650) take 18 agents from 36. Before the ninth there are 19 left. [Box grants](../../packages/game/src/legacy.ts#L301), [trial counts and intensities](../../packages/game/src/legacy.ts#L1651) and [trial resolution](../../packages/game/src/legacy.ts#L656) bound the [starting cube placement](../../packages/game/src/flow.ts#L604). February and April contribute zero. June adds at most 4 × 1 against 16 available, August 4 × 2 more against 28 and September 3 × 3 more against 28. Failed trials are replaced for the retry. Completed ones cannot issue a second batch. Quarantine can reduce demand. The maximum of **21** was attained by September attempt two in the seed 42 run. The smallest remaining stock after that maximum was seven.

Three 1440 Table starts just before the ninth flip of October attempt one, seed 42. Reveal Toronto. With stock unchanged, Event funding opened at 10/10 with 18 agents, seven cubes and 26 Threat discards. Two artificial forks reached the end sheet and 217 instead.

- Set both `campaign.diseaseCubeSupplyMax` and the available cubes to 20. Toronto took only two of its three and the reason named starting intensity there.
- Keep 28 cubes but distribute all 19 spare agents elsewhere, skipping Toronto. The missing agent ended setup before intensity. **Stress-only contradiction** — Inspect board → Action log said “Toronto · +1 agent” next to the shortage. Zero landed. [The flip](../../packages/game/src/flow.ts#L650) logs the requested quantity.

## Verification and limits

All six root commands passed, including 186 tests. I ran `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` and `bun run build`. The build warned about large chunks.

- Ran [the recording CLI](../../scripts/recording-coverage.ts) as `./scripts/recording-coverage.ts --json <backup>` separately for each of the **33** final exports. All matched, **104 commands** verified, **137 frames** including starts passed `violations`. Both controls contribute one command each. Reopened copies and interim downloads are excluded.
- At all 31 end frames the only offered command was Continue. The remaining stack was wait-continue → resolve-postgame → route-after-postgame. Direct refusal probes rejected the last command again at each end and a second Continue after entering debrief, 62 refusals in all. Twenty-nine transitions added a result. March and June paused before evaluation.
- Rebuilt each Continue transition, saved and parsed every position through the tally or the interruption, then resumed it. All 104 positions kept their moment. I compared the public reading prefix, hidden target field and grade on five projections each (p1–p4 and an observer, with only two seats in the shared case). No premature grade, named unrevealed target or extra reading appeared in those fields. Results increased once at the tally, with no annual score or ending list in these projections. The full backup can contain later consequences already.
- No controls changed. Top draws moved to Threat discard, Incident bottom cards to Game End and the report followed the draw sequence. End mission with a short deck went directly to the sheet. Rejoin settled on the current report, vote or line. No document scroll or uncaught client error observed. This is sampled motion and disclosure evidence. I did not audit every intermediate frame, sound, feedback, historical migration, later cleanup or all possible board distributions.

Neon XHigh independently reconstructed the original 30 cases at `5327b4ce` and drove both Atlanta variants, the delayed discard and the artificial agent shortage in Chrome. The three final-objective runs, corrected setup references and separate first-attempt and retry descriptions followed that review.
