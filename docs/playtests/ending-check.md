# December alternatives and final review · 2026-12-12

**Full spoilers for the lead.** M12, M12C, M12S, M13 and parts of B04, G09, H05–06 at `7dccac8`. Controlled four-seat rehearsals, seed 42. No earned fork, live saves, shared voting, audio judgment or claim of a continuous playthrough. Expectations came from both [original](../game/records/legacy/12-07.md) and [sealed](../game/records/legacy/sealed-12-07.md) cards, the [debrief book](../game/records/debrief/), [Rules K, N and X](../game/rules/rulebook.md) and the two [Door 41](../game/records/door/41.md) tiles.

## Integrated follow-up

At `0de928c` the ballot names both actual D184 choices. The group can stop D164 before the first flip or after a partial reveal. At `ccfd7f0` Area 8 carries the replacement instruction when 41 has already been placed. D144 retains the Atlanta–Washington checkpoint and D164 removes it. The findings below describe the earlier build. [Integrated evidence](../archive/implementation-history.md#evidence-and-handoff) records the separate multiplayer, replay and physical checks.

## Findings for the lead

- **The sealed ballot changes the question.** At [D184](../game/records/debrief/184.md) Cooper is already with Sabik. Choosing and confirming “Turn Cooper in to Sabik” allowed Sabik to proceed (D138). “Let Cooper go” actually stopped Sabik by force (D158). The printed alternatives are allow or forcefully stop. Reproduced on the built table with two Allied teams in San Francisco.
- **[D164](../game/records/debrief/164.md) says up to four.** With Genome outstanding, the table required four flips. After one, two and three, the only legal answers were the remaining 18, 17 and 16 tokens. No early finish. With two backs left, the command probe requested two. With none left or Genome completed it skipped the prompt.
- **Delayed overlay gives a stale instruction.** With 41 filed before discovering 8, enter from Loading Dock. Area 8 still tells the player to take one Action token. Continuing reveals Madrid with zero tokens gained, as [the replacement](../game/records/tile/ac1b47.md) requires. The blueprint then reads Filed. The reveal works, but there is no correction on that reading.
- **Checkpoint discrepancy.** Put a Washington–Atlanta checkpoint down before the last pursuit move. It survived to D181. Both answers cleared it. D164 and D179 explicitly require removal. [D144](../game/records/debrief/144.md) only directs completion. No further pursuit was active.

## What the client showed

Built with `bun run build`. Ran `bun run start` on the worktree API port 27241 and `bun run ui:preview --host 127.0.0.1 --port 27240 --strictPort`. Reloaded after starting the API to supply the scans. Used private Chrome, first `/debug/table` in full view, then the poster at `/`. Single operator controlling four seats. Used table staging and `__season0.loadSave` for isolated starts, then buttons, keys, Checkpoint and Restore. Measured the document at 1440×932 and 1728×1117 without page overflow. Used reduced motion at the larger size.

| Input | Physical result |
| --- | --- |
| Agent Sabik report, Start December, draw through 12-05 | Original D209, Morris on Cooper as hostage, then Genome, Capture, LION’S TOOTH. Sealed D109, Morris on the operation then Next line → Sabik on the failed extraction and protective custody. Genome, LION’S TOOTH, Bring Cooper. Both sizes showed the sealed speakers in order. At 1440, restored from Sabik to the Morris checkpoint. “Protective custody” disappeared from rendered text and accessible labels. The projected history still ended with D109. Advancing brought Sabik back. |
| 1440 · Drive team, Allied 1 in Tokyo → San Francisco, spend one action | Last lead removed. D181 → Choose → talk → D164. Turned both Entrance–2 tokens, Entrance–6 and 2–3, returning with three actions. From the same pending decision on a fresh copy, force → D144 and Cooper returned to the CIA. |
| 1440 · Acquire targets → Bring Cooper to Sabik, spend one action | D184 → Choose → Let Cooper go → Confirm → D158. Restaged at the decision and took the other answer to D138 and Sabik’s message. |
| 1728 · Escalation → Spread pursuit | Shanghai failed Capture. D179 led back to the turn with the failure in the log. No ballot. |
| 1728 · Original Laboratory, Complete mission, spend one action | Discarded five, read D107, opened pocket 41 by Enter, checkpointed the overlay, pressed it, restored and pressed again. One 41 in opened doors. Agent 3 was outside in Novosibirsk with 0/7 cards. Blueprint changed from +1 Action token to LION’S TOOTH. The objective still showed four candidates. On a staged Loading Dock approach at 1440, revealing Toronto to enter Records kept Toronto and disclosed Khartoum. |
| 1728 · Sealed, Acquire targets with Madrid covered | Identify city was disabled. A one-of-six warning preceded the blind attempt. D155 put Madrid in Agent 3’s hand, 2 → 3. Assigned one token each to Agents 1 and 2. With this result carried to the Laboratory, discarded Warsaw, Madrid, Rome, Leopoldville and Toronto. D107 went straight to the map. Records still offered +1 Action token. Separately, original LION’S TOOTH last went from D155 straight to 3/3 and Begin debrief. |

### Interrupt, finish and revisit

Used Continue → Import a backup → One screen on two separate staged **over** saves below. Each recording therefore contains only the closing command and its presentation. Both showed one complete, two unresolved, Player deck exhausted. Begin debrief failed the remaining two, stamped Failing and changed funding 9 → 10. Both drew 12-06, 12-07, the two ending readings, 12-08, the tally, D240 and the deck warning. No second attempt or spending.

- **Original, Genome only, 1440.** D179 then D117. Downloaded at D247 and chose Save and leave. Replays → December in progress → End stopped at 8/8, D247. No Langley follow-up, score or MIA text in the rendered text or accessible labels. Continue restored D247. Advancing gave D249 and the Langley account. At close, selected November attempt 2 (Lima during Mexico City, eight turns, 10 → 10), then Right returned to December (one turn, 9 → 10). The closed replay reached 16/16.
- **Sealed, LION’S TOOTH only, 1728.** D196 then D129. Reloaded on the mission tally, D248 and annual tally. Each restored in place. During D248, inspected the board and Readings. The printed 12-07 references were available. ZODIAC appeared only on advancing to D251. At close, Inspect board → Field files → Personnel showed −655 and D240. In Replays, stepped from 0 through D248 at 8/16 to D251 at 9/16. Step back removed ZODIAC from text and accessible labels. End returned to −655 at 16/16.
- Both downloaded final saves passed `violations`. Each had 23 results, one annual Personnel entry, one ending pair and no pending presentation. Rebuilding each recording returned −655. Opposite 25-point rows were credited. The two November attempts per branch and earlier calendar entries were milestone history.

## Command matrix

G = steal Genome, L = stop LION’S TOOTH, C = complete the branch encounter. The pair in each cell is the observed reading order. Also advanced each pair in the built client. Besides the two poster runs above, restored the other six at 12-07 in Table & Turns and pressed Continue twice. Original at 1440, sealed at 1728.

| G | L | Original | Sealed | C missed | C completed, either answer |
| --- | --- | --- | --- | --- | --- |
| Yes | Yes | 243 → 249 | 246 → 251 | Adequate −535 | Succeeding −505 |
| Yes | No | 247 → 249 | 244 → 251 | Failing −655 | Adequate −560 |
| No | Yes | 245 → 249 | 248 → 251 | Failing −655 | Adequate −560 |
| No | No | 252 → 249 | 250 → 251 | Failing −680 | Failing −680 |

All 44 finishes matched. Per deck, ran no completion, G, L, GL without C, then C, GC, LC and all six permutations of GLC with **each** answer. Every close had one filed review, D240 and `finished`, zero non-Undo options and a rejected second `CONTINUE`. Eleven early failures cost 440, eleven late failures cost zero. The unchanged 17 Exposed and three Contaminated cities cost 200. December then contributed −40, +55 or +85 and each of G and L added 25. The encounter changed evaluation where applicable, never the ending pair.

### Reproduce the probes

Use [game exports](../../packages/game/src/index.ts). Clone `createMilestoneScenario("december-cia" | "december-sabik", { playerCount: 4, seed: 42 }).state.world`. Check `violations` before and after, dispatch through `createGameSession({ world })`, and carry the resulting world forward. These are staged positions. Team deployment, access to the Laboratory, extra cards and deck exhaustion were supplied. Objective statuses and debriefs came from accepted commands.

1. Before the sequence, for C place Allied 1 in Tokyo on original, Allied 1 and 2 in San Francisco on sealed. For L put Neutral 3 in Khartoum or Madrid respectively. Use p3 for actions. Original C uses `drive-team:allied-1:san-francisco`. Sealed C uses `acquire:dec-s3`. One Allied team alone was refused. Take p1’s `december-choice:a` or `:b`. D181 yielded 144/164 and D184 yielded 138/158. Resolve any D164 flips with the first offered token each time.
2. L uses `acquire:dec-3` or `acquire:dec-s2`. The hidden card went to seat 3 even when L finished the mission. Earlier, give one token to seat 1 and one to seat 2. Supply 12 → 10, or unchanged at 12 when last. On fresh starts all four projected targets were null. No legal Identify option. Explicit `identify-target-city` with the L id and empty cards was refused for that objective. Separate misses with only Neutral 3 in São Paulo or Allied 3 in San Francisco yielded D117 and discarded the target. Following those misses with G gave D107 without 41. The engine treats a failed L as resolved.
3. Immediately before G, put seat 3’s Soviet alias in Novosibirsk inside `pearl-laboratory`, PEARL doors 1–14 open. Reveal adjacent security. Move the first City in deck order to hand using `removePlayerDeckCard` until holding five Cities. Spend those five via `complete-infiltration-objective` on `dec-1` or `dec-s1`. D107 returned the pawn and added 41 only with L still active. For the delayed case omit 8 before G. From either result with 41, stage the same pawn at Loading Dock, reveal adjacent security, return Toronto from discard or take Hanoi from deck respectively. Infiltrate to Records with that card. Both initially known and newly discovered rooms revealed the target without a token. Only the latter produced the Area 8 reading.
4. For any remaining active objectives move cards from the back of the Player deck to Player discard with `removePlayerDeckCard` until one remains. p3 `END_ACTIONS`, `DRAW_PLAYER_CARDS` → over. Use `toSave` here for the poster. p1 `CONTINUE` read unresolved failures in printed order, original 196/179/117 or sealed 196/117/129, omitting resolved objectives. No forced meeting.
5. Separate original pursuit failures. Add Tokyo beside the starting San Francisco lead, decrement supply and swap Player deck indices 0 and 8 (Escalation 1). End actions, draw, resolve Increase, Add agents (Jakarta), Intensify and Pursuit. For the shortage case also put the remaining ten on Atlanta, Los Angeles, Mexico City, New York, Toronto, Washington, Bogotá, Buenos Aires, Lima and Santiago before Pursuit. With a Washington–Atlanta checkpoint both the Shanghai and empty-supply cases returned all 12 Pursuit and 12 Checkpoint tokens, D179 once and no decision.

### Deployment report

For each branch start `createSeatedCampaign(4, 42)`, p1 `BEGIN_JANUARY`, then `advanceThroughMonth` until the December lobby. Substitute just the August `deployment-report` answer in the dispatched decision. Decline Sabik for original, accept for sealed. Verified the answer filed on 08-10, then dispatched p1 `START_GAME`. The following reading fell between 12-01 and 12-02 in each of eight runs. For pollen only, staged funding 6 before Start to avoid the cap.

| Filed answer | Original | Sealed |
| --- | --- | --- |
| jellyfish | D126 · 10 → 9 | D126 · 10 → 9 |
| agent-sabik | D209 · 10 → 8 | D109 · 10 → 10 |
| pollen | D140 · 6 → 8 | D140 · 6 → 8 |
| unknown | D120 · 10 → 9 | D120 · 10 → 9 |

## Synthetic score boundaries and recovery

Both [12-08](../game/records/legacy/12-08.md) and [sealed 12-08](../game/records/legacy/sealed-12-08.md) score in multiples of five. Used the nearest attainable neighbors on both sides of every threshold. Each row ran on both decks. The independent sum, stored score, evaluation reading and Personnel total agreed in all 24 runs. Also restored the built annual sheet at 1728 and advanced to each tier, original 295/450/800 and sealed 300/650.

| Total | Succeeding | Adequate | Early failures | Late failures | Exposed | Debrief |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 295 | 5 | 4 | 5 | 3 | 17 | 240 |
| 300 | 2 | 8 | 4 | 2 | 17 | 239 |
| 305 | 4 | 5 | 4 | 3 | 17 | 239 |
| 445 | 1 | 10 | 1 | 1 | 17 | 239 |
| 450 | 2 | 10 | 3 | 0 | 17 | 238 |
| 455 | 4 | 7 | 3 | 1 | 17 | 238 |
| 645 | 9 | 2 | 2 | 1 | 17 | 238 |
| 650 | 6 | 6 | 1 | 0 | 17 | 237 |
| 655 | 8 | 3 | 1 | 1 | 17 | 237 |
| 795 | 11 | 0 | 1 | 1 | 12 | 237 |
| 800 | 11 | 1 | 1 | 0 | 17 | 236 |
| 805 | 11 | 0 | 1 | 1 | 11 | 236 |

Start with GLC answer b at over. Replace January–November results only. Reserve one success for December. Assign remaining successes first, then adequate months, then failures. Give the last N months through November a failed first try, N = Early failures. Use their second attempt for the listed month result. Set completed/failed counts to all/zero, all but one/one or zero/all respectively. Keep three Contaminated and the first listed number of already Exposed cities in object order. Clear excess exposure intensities. These histories isolate scoring, including both 25s. Earlier reasons, funding and infection history were not reconstructed. Dispatch the same closing command.

For those 24 transitions and the eight missed-C matrix entries, round-tripped every pre-close presentation position through [saveCampaign, JSON, parseCampaignSave and resumePresentation](../../apps/ui/src/lib/session/presentation.ts). Checked **432 positions** (216 per branch). Each retained its index, current moment, one new result and score inputs. On `viewFor(disclosedWorld(restored), "p3")`, newly visible reading references matched the completed prefix. Final score stayed null, ending list empty and the annual Personnel entry absent during the presentation. This checks the projected history and fields, not every network payload or accessible surface.

All six root checks passed. `bun run lint:ci`, `lint:design`, `lint:arch`, `typecheck`, `test` (146 passed) and `build`.
