# Equipped effects at the table

**Campaign spoilers · December 12, 2026 · `ab25a6e` · E06, V01, V03, B01, F02.** Built Table recordings retained uses of **12/12 occupations, 3/3 specializations and 31/31 assets**. All seven numbered Visas moved a pawn. These are staged starts, separate from [engine rehearsals](effect-check.md) and earned play.

**Short deck wording.** At zero actions with one Threat left, [Tracking Device](../../packages/game/src/options.ts#L1134) promised “peek top 2 Threat cards (free)”. Only one appeared, correctly under [007](../design/directives/007-rebuild.md). After reopening, [Decks](../../apps/ui/src/lib/game/GameTable.svelte#L621) said “Inspect 1 known threats”. Show the available count and singular. The [printed limit question](refusal-check.md#findings-for-the-lead) remains. I found no blocked usable power or incorrect charge in these runs.

## Repeat the starts

Run `bun run build` then `API_PORT=41383 bun run start`. I used [Chrome](../../scripts/interaction-harness.ts) with disposable profiles on loopback, 1440×932 and 1728×1117 across the cases, reduced motion for Table. No document scroll in sampled views. Start in Debug → Table & Turns, three people, seed 42, [Lab 1](../../packages/game/src/playtest.ts#L1213), F8. Identify city from Washington offered three European reveals. Madrid, Moscow and Rome exposed Paris at 7/7 and three actions. This debug check is outside the totals.

For each November fork use `getScenario("lab-kit-occupations-events").build(42, [1,2,3].map(i => ({id: "p"+i, name: "Agent "+i})))`. Clear active restrictions and all aliases’ assets and liabilities. Give black the listed occupation on its matching active alias, retaining its specialization. Equip only named assets, alive and unused unless specified. Move cards between hands, discard and deck, using `removePlayerDeckCard` for deck withdrawals. Balance supplies. Import [toSave(world)](../../packages/game/src/engine.ts) with a fresh recording (`save.record = createRecording(structuredClone(save))`) via Continue → Import a backup → One screen or Host online. Each row starts afresh unless linked. Ordinary orders cost one action each.

## Two connected seats

Host claimed Agent 1 at 1440 and approved the 1728 guest for Agent 2. Agent 3 stayed away. Reverse sizes for the last row.

| Start | What each side could do |
| --- | --- |
| **Research Assistant** Allied, **Aluminum Salesperson** Neutral with **Tracking Device** and **Politician** in Washington. Transfer Weekend Rendezvous and New York to Agent 2 with **Prescription Pills**. | Share London in Washington waited for guest agreement. Guest went 7/8 → 8/8. Host switched to Neutral, peeked for free and took Tokyo. Guest played Weekend Rendezvous off turn to move themselves to Atlanta, gaining a Symptom. Host passed Madrid remotely to 8/8. Take and Pass resolved directly. Guest reloaded and read “Used this turn” on the job, device and contact. Host Undo returned Madrid and restored one action, guest saw 7/8. Passing Rome spent it again. |
| Same deal without Pills | The same agreed gift stopped at 8/7. Host saw Waiting and Undo. Guest alone could discard Cairo. After the switch, the guest’s Rendezvous moved Agent 1 with Allied 1 and Neutral 1 to Atlanta. Two actions remained. |
| **Medical Conference Coordinator**, **Crime Boss** in Toronto, **424**, **715**. Put Allied 2 and three agents in Atlanta. | Host moved Agent 2 to London, removed one agent remotely in Toronto and one adjacent in Atlanta. Guest saw London and both once-per-turn marks in the host’s passport. 424’s slip refused reuse. 715 cleared Atlanta’s remaining two. Guest saw that count in the log and had no active orders. |
| **Cargo Pilot**, Tracking Device and 715. Give Agent 2 Rendezvous and Airlift. Move Allied 2 to Atlanta. Add a London safehouse and two agents there. | Host peeked. Guest stayed on the board and opened Decks → Inspect 2 known threats. Both saw Bangkok then Kiev. 715 emptied Atlanta, became unavailable, then worked again after Cargo flight carried Allied 1 to London. Guest Airlifted the host and van to Paris. Host saw both arrive with one action left. |

## Independent one-screen forks

| Effect and setup | Paid and observed |
| --- | --- |
| **Electrician**, **Shortwave Radio**, **Code Book**, **Shop Owner** in Washington | Exchanged London and Moscow for Kiev. Revealed only Madrid and Rome from Washington, keeping six cards after identifying Paris. Undo locked. With only Code Book the slip required a European safehouse. |
| **Hospital Administrator**, **Cobbler** in Washington. Keep London, Madrid and Rome, discard the rest and add Washington, New York, Toronto and Tokyo. | Assembled Allied 3 for London, Rome, Washington and Toronto. The sheet named the discount. Separately converted Neutral 1 to Allied 3 for London, Rome and New York. |
| **Clinic Planner**, **Black Book**, **405**, **Test Pilot** in Washington | Discarded London to build there and Rome to send Allied 2 there. Removed Europe’s Satellite. Paid Madrid to fly to Paris. Spent a token at zero for one action and built there without a card. |
| **Visas 1–3** in separate starts | **1** to Moscow with **Street Cleaner** cleared three agents. For **2** and **3** discard the three Events, take Agent 3’s Mild Paralysis and add a cube at destination. **2** to Moscow with **Red Army Doctor** and **3** to contaminated Toronto with Cargo Pilot and **Army Doctor** there each returned the Symptom and prevented new ones. With First Assistant instead in Moscow, gained one. With the contact marked Deceased in Toronto, gained two as warned. |
| Cargo Pilot and **Transport Crew** | Add a Paris safehouse. **Visa 4** carried Allied 1 to Toronto, forcing a discard at eight after exposure. Discarded Moscow. **5** to London and **6** to Rome left the van behind. Cargo flight reached Paris. Separately **Forged Papers** added Moscow to Commercial flight, which discarded Moscow. **7** then reached Tokyo. The Electrician with only Code Book could not choose Moscow. |
| **Gunbrella** and **Deep Cover**, three agents in Washington | Research Assistant chose one, undid it and chose two, leaving one. First Assistant removed all three immediately with or without Gunbrella. Only Deep Cover scored in the overlap. |
| Research Assistant with **Treat**, **Field Medic** in New York, **Unapproved Supplements**, **Experimental Medicine** | Started Washington/New York/Atlanta at 3/2/1 cubes. Field treatment in New York, Supplements in Atlanta, Treat then Experimental care in Washington ended at 0/1/0 in four actions. |
| **First Assistant**, Tracking Device and **Spy Camera**. Discard the three Events and Agent 3’s Washington. | Peek locked Undo. Recover Kiev → Undo restored four actions and only the job. Recovered Prague and drew Washington. Reload kept both usage marks and two actions. For the short deck above, move all but the top Threat to discard and set strata to `[1]`. The slip refused a repeat peek. With none and `[]` the slip named the empty deck. |
| Begin turn via `stackForPhase("playing.surveillance")` | **Plastics Technician** in Moscow with a safehouse and **Dr. Robert** there gained one then two tokens, 3 → 6. With four on each player and none in supply, no grants. Separately **Collective Manager** in New York with surveillance two plus Satellite spent the final **Suitcase Full of Money** box. Reload removed that option. Discarded Madrid then London, zero scratches. Passport showed Spent and three crosses. |
| [PEARL fixture](../../apps/ui/src/lib/debug/infiltration.ts), four seats, seed 42 | Deal with **Infrared Goggles** on active Soviet gave two tokens on entry, none on exit. Reload showed Used this turn. In Computer and No computer swap slot-zero symbols on p-e1 and p-e9 as in the [site audit](site-check.md#findings-for-the-lead). **Portable Computing Device** let Osaka 4 alone open Gatehouse through Neutral + 5. Kept Osaka. Without it the door named missing 5. |

## Recording boundary

Used Table menu → Download backup. Ran `./scripts/recording-coverage.ts --json <backup>` separately per file and took the union of retained IDs. **26/26 end saves matched**, including four paired host downloads. **67/67 commands verified** (53 actions, five decisions, three Events, three turn starts and three Undos). All **93** initial and subsequent [frames](../../packages/game/src/record.ts) passed `violations`. Holding an item or undoing its only use earned no credit. No command-only additions. Clicks, previews, unsubmitted refusals, earlier results, acquisition paths and wider combinations are outside these counts.

Passed `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (182 passed) and `bun run build` (chunk size warning).

## Short deck recheck

In the integrated build after `af44a92`, imported a separate Tracking Device position with zero actions, one Threat card, a single stratum of size one and the other Threats in discard. At 1440×932 and 1728×1117 the action now offered the last Threat card for free. Use free action showed a single top card. Escape, Decks and Inspect 1 known threat reopened the same one-card spread. No document overflow. A separate one-command recording of the same choice replayed exactly.
