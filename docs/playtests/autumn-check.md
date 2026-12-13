# Autumn alternatives · December 12, 2026

Full spoilers. Partial M08–10, E12, G09, H01–08 on `3cd816c`. These controlled forks extend the [site rehearsal](room-check.md). The objective results, readings, decisions and next deals came from commands. Travel, starting hands for specific routes, teams, some room positions and short decks were staged.

**Open finding · false cover loss.** In the built Courtyard at 1728×1117, Agent 3 took the two-token offer, chose Collective Manager and discarded Leningrad. The log showed both “Protected by Collective Manager (discarded Leningrad)” and “Scratched 1 cover to take 2 Action tokens”. Hand 3 → 2, tokens 0 → 2, scratches still zero. Repeated in the Director’s Office at 1728. The log claimed one scratch, the track stayed at zero and hand size went 4 → 5. [The reward receipt](../../packages/game/src/plays.ts) assumes the player scratched. The saved cover and rewards were correct.

**Open finding · HQ tears interrupt Question 12.** [Operations 73](../game/records/operations/i17.md) says to destroy both cards at the beginning of September. The [engine](../../packages/game/src/legacy.ts) retires 72 and 73 before 09-01. The [presentation](../../apps/ui/src/lib/session/presentation.ts) leaves their tears until after all readings. In the live September start, 09-09 told us to begin the assessment at index 25. Positions 26–29 of 30 then made us tear the HQ pair before we could answer. At both destroyed positions `disclosedWorld` still omitted 72 and 73 from `destroyedOpsCards`. Reload on 73 preserved the right tear. Each card was destroyed once.

## Reproduce

Use [game exports](../../packages/game/src/index.ts). Start `createSeatedCampaign(3, 42)`, p1 `BEGIN_JANUARY`, then `advanceThroughMonth` to the August lobby. Override only Q4 to DISAGREE during dispatch to avoid Oversight Required. Start each game, use first legal decisions, default Events and Allied aliases unless specified. Finish upkeep for all three without purchases. The baseline has ten Infection cards. Each new recording starts at a saved position.

On a copy of turn one, assign the first unused matching team per city. For room starts put the active pawn in the site city with its Soviet alias, set its room, open that area's door and reveal adjacent tokens. Move missing cards from deck with `removePlayerDeckCard`. For exhaustion move all but the first Player card to discard from the back before acting, then end actions and draw. Run through `createGameSession`, `optionsFor`, `recordGameStep` and `saveCampaign`. Carry the resulting lobby into the next setup unchanged unless noted. For interrupted starts use adjacent `recordingFrames` and the zero-based [presentation](../../apps/ui/src/lib/session/presentation.ts) index with the recording through that command.

## Results and retries · recorded commands

Ran **all eight subsets** of completed goals in each month. Start September after August 3/3 with 65 and Pollen. Start October after September 3/3 with Q12 = 3. In each first attempt, complete the selected goals in table order, then exhaust the deck if any remain. Debrief failed the rest in printed order. All three complete gave Succeeding, two Adequate, zero or one Failing. Each of the twelve Failing positions got a fresh deal and two finishes, completing everything outstanding or losing again. Completed goals stayed marked without another grant. All second attempts advanced. No second monthly packet, assessment or free equipment offer.

| Month and action | Success / failure | On retry if missed |
| --- | --- | --- |
| August · Secret Annex, discard Jakarta, Manila, Lima | [123](../game/records/debrief/123.md) → 64 and 65, back to Leningrad / 142 returned HQ to reserve | HQ redealt. Filed 64 on success. No HQ on the retry with 123 already earned. |
| Disrupt Shanghai, Bombay, Peking, Riyadh | 203 / [100](../game/records/debrief/100.md) exposed all four at intensity 2 and discarded four despite the printed “three” | [212](../game/records/debrief/212.md) → 68. Two Soviet teams in Shanghai, 233 removed its mark and Infection / 185. |
| Acquire Mexico City | 151 gave Agent 3 Mexico City, bugged the center and filed [82](../game/records/operations/i08.md) / 215 discarded it and left a plain center | 69, two Neutral there → 216 bugged it without 82 / 173. |
| September · Records, discard Leningrad, Warsaw, Johannesburg | [182](../game/records/debrief/182.md) returned Agent 3 to Novosibirsk / 145 | PEARL available even after Records succeeded. Fresh security. |
| Disrupt New York, Havana, Mexico City | 230 / [178](../game/records/debrief/178.md) exposed all three at intensity 3. Both drew 09-10 before the next failure. | [220](../game/records/debrief/220.md) → 83. Two Allied in New York → 124 removed its mark and Infection / 152. |
| Acquire Jakarta | 234 gave Agent 3 Jakarta and bugged the center / 218 discarded it without a bug | 84, two Neutral there → 103 bugged it / 168. |
| October · Medical Ward, discard Osaka, San Francisco, Shanghai | [180](../game/records/debrief/180.md) returned Agent 2 and offered a checkpoint / 217 | No checkpoint offer with the exporter already caught. |
| Acquire Johannesburg with two Allied | [222](../game/records/debrief/222.md) gave one token to Agent 3 / 128 | No repeated token when already complete. |
| Drive Allied 1 from Paris to London | [101](../game/records/debrief/101.md) / 172 | London restarts only on failure. Second miss → [241](../game/records/debrief/241.md). |

For retry rooms supply the first qualifying Cities in deck order up to three in hand. Stage a safehouse at Novosibirsk for Callous when driving after the Ward. Three wins in sequence gave funding 10 → 9 → 8 → 7, budget four each. Three separate first-attempt wipeouts hit 10 with three points. Separate blind attempts covering Washington or Tokyo instead gave 215 or 218 immediately.

### August reports and evaluations

- [0002](../game/records/legacy/08-01.md) issued four Soviet identities with Deep Cover. Covered the first 1, 2, 3 or 4 Asian cities in order. All four cards went to discard. The remaining 3, 2, 1 or 0 got marks and Infection cards. Filed [64](../game/records/operations/i26.md) for odd counts and [65](../game/records/operations/i25.md) for even. Only 65 included Cooper’s decision. The other report went to destruction.
- [08-10](../game/records/legacy/08-10.md) followed the result even on failure. Jellyfish, Agent Sabik, unknown and Pollen respectively each left one deployment entry before 20, 21, 26 and any 212. The downstream December readings are covered [separately](ending-check.md#deployment-report).
- Staged Q10–11 answers and matching July Personnel text in all 25 combinations. [08-09](../game/records/legacy/08-09.md) gave 2–6 → 153 → 56 Hesitant, 7–10 → 127 → 57 Unpredictable. For each of 64, 65 and neither (miss HQ alone), answered [Q12](../game/records/legacy/09-09.md) 1 through 5 on fresh September starts. Complete Records and trials, exhaust and advance. [10-05](../game/records/legacy/10-05.md) added one only for 65. Totals 1–3 → 199 → 58 Soft, 4–6 → 110 → 59 Callous.

### Site powers and grants

- From Leningrad, enter HQ. Reveal Lagos + Tokyo + Lima at Office, Warsaw at Secret Annex, discard the three Neutral cards. One token retained. Alternatively reveal Los Angeles at Security, Bogotá + Manila at Annex, discard Bogotá + Manila + Lima. One scratch. Both led to 123.
- Swap the tested Soviet occupation onto pink. With one Symptom, drive Warsaw → Leningrad containing three agents, a cube and Contamination. Street Cleaner removed all three agents and gained two Symptoms. [Red Army Doctor](../game/records/tile/a1a9f2.md) returned the Symptom and gained none, then Deep Cover removed all three in one action. First Assistant was refused inside HQ, recovered Cairo after exiting and could not repeat.
- [Collective Manager](../game/records/tile/e11f42.md) at Security could discard Warsaw or scratch. In September cross Entrance → Courtyard with Johannesburg. For the Office cross Laboratory → Director’s Office with Moscow and put Cairo and Delhi in discard. Both awards waited for protection. Leningrad paid instead of a scratch, then two tokens or both cards arrived. Greenhouse → Holding Cells with Johannesburg allowed three separate discards, leaving zero cards and zero scratches.

### Loading Dock and persistence

Start September at Records with doors 1, 2, 8 open. Reveal Leningrad across the Soviet corridor in both directions. Each return gave a token. Spend one after the second return for the third visit. Decline, or take New York, Havana and Mexico City in order up to the chosen count. Only p3 got the choice. Each take gave that card and [105](../game/records/debrief/105.md) on pink. Pocket 43 opened only on the first. Taking New York into an eight-card hand then discarding it left that trial prevented and the sticker intact.

| Taken | Exhaust before disrupting | Cover all remaining instead |
| --- | --- | --- |
| 0 | Three exposed, tear Relapse | 230, tear Relapse |
| 1 | Havana and Mexico City exposed | 230, keep Relapse |
| 2 | Mexico City exposed | 230, keep Relapse |
| 3 | Third 105 immediately triggered 230 and kept Relapse | No Disrupt action needed |

For team finishes, return to Records, spend earned tokens as needed and complete Records to leave. With three cards still attached, covering one or two was refused per [09-03](../game/records/legacy/09-03.md). All three with Incautious gave two Symptoms. [09-10](../game/records/legacy/09-10.md) destroyed the unused Relapse or sent one to Player discard. The first debrief opened 23 and added Decryption Book after any replacements. Doors persisted with all 19 tokens face down next game. One take followed by two losses reached October with one chronic sticker, two new Infections and one Relapse in deck.

On the three retry deals after 1–3 takes, swap deck indices 0 and 58, end Agent 2’s actions and draw twice. [Relapse](../game/records/legacy/09-11.md) gave Agent 3 exactly 2/4/6 Symptoms despite using Allied. At nine cards only Agent 3 discarded Rome and Scramble Teams, keeping six Symptoms and Novosibirsk. Separately set campaign RNG state 3 before the three-sticker retry. Dealt Relapse went to discard, six Symptoms and two excess discards before alias selection.

### October decisions

Placed Atlanta–Washington or declined at 180. At 101 checkpoints cleared and stopping after zero, one or two flips worked. With interrogation last, 222 still required assignment before the result. Separately add a Paris lead and Atlanta–Washington checkpoint, subtract both from supplies and swap Escalation 1 to the top (index 3 first attempt, 6 on the all-failed retry). Draw twice and resolve all four steps. Prague failed pursuit. 172 restored both supplies to 12. The second failure left seven leads and the checkpoint, consistent with 241 giving no removal instruction.

[10-06](../game/records/legacy/10-06.md) opened 27 before the choice. Declining left the goggles available. Assigned them to black Allied or pink Soviet with budget intact. After the Ward-only failure, stage pink Soviet at Novosibirsk on retry. Enter → exit → enter yielded two tokens total. The goggles also persisted from a first-attempt win to the November offer.

## Built interactions and limits

`bun run start` on worktree port 36241, incognito, one screen. Zero document overflow on sampled screens at 1440×932 and 1728×1117.

- **Table & Turns.** At 1440 completed the Annex, read Cooper’s dated memo then the shadowed visitor, drew both reports, filed 65 and tore 64 by keyboard. At 1728 reversed the choice on a fresh copy, separately played the Office route to 123, opened 43 after taking New York, reproduced the Courtyard receipt and read 182 without a face reveal. Tore Relapse after 178 and reached 145. Advanced evaluation 3 at seven and evaluation 4 at Q12 = 3 with each report. Saw 127, 199 and 110 respectively. Continued 241 back to the failed pursuit log.
- **Poster → Continue → Import a backup.** At 1728 resumed August’s 3/3 tally command at index 2, submitted Pollen and reloaded before 08-11. Opened 20, 21, 26, confirmed unused budget and started September. Lifted lid and tray, reloaded at Pull the tab. At 1440 pulled it, opened 0003, pressed R, turned the insert and opened 47. The delivery with 21 tokens appeared only after unsealing. Tore 72 after 09-09, reloaded on 73, tore it, answered 3 and reloaded at setup. One Personnel entry.
- **Separate live imports.** At 1728 took Mexico City on visit three and reloaded on 230. Drew 09-10 and Relapse, returned with six cards, three stickers and one discarded Relapse. At 1440 resumed 180, declined, interrogated, gave Agent 3 the token and drove to London. Flipped Europe, reloaded with one optional flip left and stopped. Reached 3/3, 8 → 7. Opened 27, assigned Dmitri Volkov the goggles and reloaded before spending. Confirmed to November. At 1728 stepped October replay 19 → 18 → 19 across the award and returned to November at 23/23.

### Table & Turns after Neon review

- **1440.** Resumed August Start at index 2. Opened 0002, pressed the stickers, turned the insert and signed Viktor, Elena and Dmitri. All four aliases including Nadia had Deep Cover before drawing 08-02. Separately tore four blanks after 203, acquired Mexico City at 1/6 covered, pressed Center then Bug, drew 82 and reached 3/3. From 212 drew 68 and 69. From 09-12 opened 23, read Portable Computing Device and Suitcase Full of Money, continued through 220 and drew 83, 84 and Decryption Book.
- **1728.** On the three-sticker retry drew Relapse first. After the second draw, Agent 3 had 9/7 on Agent 2’s turn. Discarded Rome, restored at 8/7, discarded Scramble Teams without playing and returned to Agent 2’s Threats. In the RNG 3 retry, Shuffle and deal showed Relapse in discard. Only New York, Buenos Aires and Warsaw were listed at 9/7. Discarded the first two to reach alias selection. On October retry, entered PEARL, exited and entered again. Two tokens after the first entry and still two after the third action.

### Audit boundary

Ran `./scripts/recording-coverage.ts --json <save>` per embedded recording. All 177 controlled endpoints matched, 1,611 commands, zero invariant violations. Across 2,796 presentation positions, JSON save → parse → resume preserved index, current moment and disclosed world. Neon XHigh repeated those checks and reproduced the Courtyard finding. All six root checks passed, including 156 logic tests.

All 23 browser snapshots matched as well (108 steps, 284 presentation positions including repeats). Keeping the longest run per branch left **15 runs, 77 steps**. Comparing commands and timestamps with the starting backups identified **34 imported and 43 new**. The imported prefixes were Annex report choice (1), Courtyard and Director’s Office (2 each), August deployment (5), third Dock visit (8), Ward (1), 0002 (1), blank tear (3), Relapse deal (10) and draw (1). Browser and controlled counts overlap.

Only the interactions listed under Built were exercised in the client. Other outcomes are engine and recording evidence only, including the complete retry matrix, August trial coverage and failure, partial Dock failures, one- and two-sticker Relapse draws, Street Cleaner, Red Army Doctor, First Assistant and Holding Cells. No earned campaign, multiplayer races, audio judgment, full upgrade matrix or exhaustive layout review.

## Integrated recheck of protected room rewards

After `6d83f8f`, used a September table with Agent 2 as Collective Manager in PEARL and Novosibirsk in hand. At both 1440×932 and 1728×1117, accepted the Courtyard reward, chose protection, discarded Novosibirsk and received two Action tokens. Repeated in the Director’s Office with Lagos and Lima in discard. Both cards entered the hand. In both rooms the log recorded protection and the correct reward, with no false scratch or document overflow.

The engine retained zero marks in both protected cases. When the same operative chose to scratch, both rewards waited for a liability and the page kept one mark. The coverage CLI verified four earlier protected commands and ten current commands including the scratch variants. Restored histories show the reward independently of its cost.
