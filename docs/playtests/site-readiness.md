# Infiltration readiness · December 12, 2026

Full spoilers. H01–04 with B03–07, E05, E12 and V04. Built from `cf9de0fc`. Four synthetic seats, seed 42. **The crossings and rewards held up. Keyboard handoff into a mandatory PEARL reveal still needs work.** No earned play or campaign completion claim.

## Findings sent to the lead

- **Decryption Book opens the right sheet but leaves the keyboard on Turn 1.** In Table & Turns at 1440×932 and One screen at 1728×1117, start with Visit → Langley Briefing Room. Take Decryption Book, confirm both scratches, discard Baghdad and play the new Event from hand. PEARL opens with four flips due. After settlement, focus was on the noninteractive `span[data-vote-return]`. At 1728 Tab went to Open full action log, skipping the eligible backs. Return to map → Open blueprint focused the first eligible back, 3–4. The automatic switch should offer that same starting point. The four flips and return to Langley worked.
- **Langley entry copy.** In Table at 1440 resume Wrong alias for Langley. Blueprints → Langley correctly refused Neutral in Washington with four actions still available. The Entrance accessible name included “Must use a allied alias to enter Langley”. Return to map put focus on Blueprints.

## Reproduce and interpret the evidence

Ran `bun run build`, then `API_PORT=41863 bun run start`. Used isolated incognito tabs on 127.0.0.1 and localhost at that port, with separate browser storage. Used Debug → Infiltration, Debug → Table & Turns → Backup → Resume and the poster’s Continue → Import a backup → One screen or Host online. The document matched the viewport in sampled views at 1440×932 and 1728×1117. The long index scrolls internally.

Use [fixture](../../apps/ui/src/lib/debug/infiltration.ts) and [game exports](../../packages/game/src/index.ts). For imports take the fixture world, call `toSave` and attach a fresh `createRecording` as `record`. Approach takes the destination room and edge. Visit stages entry effects, including any pending decision. Start each row independently unless it explicitly continues another. **Commands** below used the decision owner or active player's `optionsFor`, a new session from the JSON save, dispatch, then JSON round-trip, `parseSave` and `violations` after each step.

Earlier evidence covered [individual door arrivals, paired routes and single passes](site-check.md), [room and keyboard rehearsals](room-check.md) and the [corrected fixtures](site-fixture-check.md). The [motion inventory](../design/motion.md) and [interruption evidence](motion-check.md) cover more cue and speed cases. The observations below are fresh unless attributed.

## Graph, re-entry and discovery

**Commands.** For each edge in `pack.sites` approach from each endpoint. On a hatchway first unlock with Novosibirsk + Buenos Aires, exactly 10. In one sweep dispatch every offered crossing to that destination independently. All 194 landed with the same hand in the same order as immediately before movement. Counts depend on the prepared hand.

| Site | Rooms reached | Security corridors | Hatchways | Directed approaches | Offered crossings dispatched |
| --- | ---: | ---: | ---: | ---: | ---: |
| Safehouse | 3 | 2 | 0 | 4 | 5 |
| HQ | 4 | 4 | 0 | 8 | 10 |
| Langley | 4 | 4 | 0 | 8 | 52 |
| PEARL | 17 | 16 | 5 | 42 | 127 |

In a separate sweep take the last offered crossing, return by the first matching offer and take the first crossing back to the destination. Between moves select the skip option where available, otherwise the first decision until free. All 62 starts completed all three legs, **186 moves** plus ten initial unlocks. The first legs produced 40 area readings across doors 2–14. Neither return leg produced another reading. Office, original Records and Manufacturing paid a second token on the second arrival. From each room with its adjacent security up, `reject` refused all 240 directed nonadjacent pairs, including the two halves of each of 8, 10 and 11.

- **Area 1.** From `createSeatedCampaign(4, 42)`, begin January and use `advanceThroughMonth` to the first September lobby. Record START_GAME. In `presentTransition`, resume at index 14 using `saveCampaign`. At 1728 in One screen, Enter turned 47, reload restored the open entrance card at Put away, and filing it showed Novosibirsk and the Soviet requirement. The disclosed door list was empty at pocket and delivery. It contained only 1 at filing. No separate crossing opens 1.
- **Area 11.** In Table at 1728 approach Manufacturing from Clinical Trial via p-e15. Enter confirmed Lagos. A middle frame showed Lagos above the hand, four actions, the actor still at Clinical Trial and 11 sealed. The reading named both rooms. Escape inspected the board, another Escape closed the sheet, then Return to briefing and Continue left the map visible. Blueprint showed Manufacturing occupied and Access Panel unavailable from there. Reveal Lagos back to Clinical Trial, switch to 1440 and enter Manufacturing again. Focus followed the room. One action, two tokens, seven cards and no second reading.
- **Area 8 with 41.** In One screen at 1728 approach Records from Loading Dock via p-e5 after `openDoor(world, "41")`. Pick Warsaw over Shanghai or Novosibirsk. Reload during the shared reading retained the replacement instruction and unchanged Archives. Continue revealed San Francisco. Reveal Warsaw back, reload at Loading Dock and reveal Warsaw again. Records stayed Filed, San Francisco stayed on the objective and the second entry gave zero tokens, zero new adjacent flips and no repeated target announcement.

## Security, routes and camera

- **Commands.** Deal showed 3 backs at Safehouse, 7 at HQ and 19 at December PEARL. Sealed November showed four up at PEARL and eight backs at Langley. All projected backs had null symbols. Wrong alias was refused at all four sites. At HQ the three-slot Office wall accepted Prague + Bangkok + Mexico City or Prague + Mexico City + Algiers. Omitting the first card or repeating it alone failed. Langley’s three symbols allowed Shanghai + Lima. With Infrared Goggles, enter, exit, enter and exit Langley left two tokens throughout. At 101 and 164, turn one back and choose Leave the rest face down. Each ended at actions with exactly one up. These are public flips. I found no separate private security peek to exercise.
- **Workbench.** At 1440 in Slow motion → Computer, Osaka opened 2. During Opening the portrait was still near Entrance, the next back concealed and the footer result blank. At ordinary speed return to Entrance and cross again. Osaka stayed, one action remained and no new back turned. At 1728 No computer reported missing #5. Reset site after committing Rule R restored four actions, Tokyo, Cover of Darkness and #6 + #5. At both sizes Crowded kept four distinct faces in Entrance, a named occupant list, the folds and neighboring tokens visible.
- **Tunnels.** In order p-h1 through p-h5 connect Gatehouse–Monitoring, Barracks–Holding Cells, Monitoring–Archives, Medical Ward–Laboratory and Greenhouse–Laboratory. All ten locked approaches refused crossing. From the first endpoint of each, keypad nine alone and an unheld Tokyo failed. A separate seed-43 Revisit after payment retained just that tunnel, 1 and its origin area, with three Entrance tokens up. Revisit copies campaign discoveries into a fresh fixture. In the 1728 workbench on p-h5, Escape returned focus to the closed hatchway. Buenos Aires and Novosibirsk enabled the payment. Focus followed the tunnel. Delhi crossed separately. The portrait crossed the sticker as 14 folded open. Revisit kept Laboratory and the tunnel while the neighboring 10–14 token was down.
- **Entry and exit.** In One screen at 1440 use PEARL Deal → Blueprint → Entrance. Three flips, focus on Entrance. Enter on the room and confirmation exited to the map with Drive or ferry focused. Undo reopened Entrance with #6, #5 and Asia visible. Further Undo was disabled.

## Shared crossing and interrupted decisions

Host the p-h1 approach to Monitoring at 1440. Claim Agent 1 and approve the 1728 guest for Agent 2. Leave two seats away. Mute the host. The guest returned to the map and kept Lima and East Berlin while the host paid Warsaw + Rome for 12. During payment Rome was still moving, with the tunnel already visible. Both logs said Door 7. The guest reopened the sheet and saw a disabled tunnel. The host revealed Shanghai.

Reload the guest into the Area 7 reading and advance it from that seat. Both intermediate views showed one portrait over the tunnel, the flap partly turned, three actions and the earlier unlock log. Reload the host during the crossing before either chosen flip. Monitoring resumed with two due, Europe + #8 and #2 up, five cards and no second payment. Turn 8–12 Neutral. Return to map and reopen from Open blueprint. Reload both clients between flips. Only Agent 1 could turn the remaining back. Select Monitoring and press Enter to reveal Entrance–6 as Asia. Both clients showed two actions.

Cross back to Gatehouse and return on the last action. No new adjacent flips or reading. Monitoring asked for two more. Press Enter twice quickly on 3–4. One Soviet appeared with one choice left. Tab and Enter turned 3–8 Soviet. End actions returned both views to the map, with Agent 1 in Novosibirsk and Draw first card focused for the host.

## Eight room decisions

All eight grants below used One screen. Commands separately took the last grant in each Visit and each of seven optional declines. Archives had no decline. Exhausted offered none of the eight. Shortfall also withheld Courtyard with one token, Director’s Office with one discarded City and Loading Dock with a failed trial.

| Visit | Built interaction and result |
| --- | --- |
| Loading Dock · 1440 | Take Los Angeles, read 105, open 43 and put away the three stickers. One Chronic Infection on Agent 3, Los Angeles in hand at 8/7. |
| Control Room · 1440 | Choose Warsaw over Istanbul. Europe Satellite destroyed, six cards, No Satellites. |
| Courtyard · 1440 | Confirm mark 1, clear, continue. Two tokens followed the lost cover. |
| Archives · 1728 | Select Prague among 18 Cities and confirm. List discards at 8/7. |
| Director’s Office · 1728 | Assign Suitcase Full of Money to the active Soviet alias before import. Choose Leningrad + Prague. Reload at Protect your cover, still 7/7. Use the Suitcase once. Reload at 9/7 retained both cards and one use. |
| Access Panel · 1440 | Select Manufacturing–Clinical Trial, Tab to Clinical Trial–Greenhouse and press Enter. Reload retained Neutral then Africa in place of Africa then Neutral. In Table a middle frame showed both discs off their rings on separate paths. |
| Armory · 1728 | Confirm Unapproved Supplements. The receipt named Dr. Carter. Seven cards retained. |
| Briefing Room · 1728 | Take Decryption Book. Mark 5 clear, 6 discard. Discard Baghdad before receiving the Event. Play it and flip p-e13 through p-e16, Africa, #3, North America and Neutral. Back at Langley, six cards and focus on Infiltrate. In Table at 1440, inspecting PEARL before choosing and then using Choose returned to Langley. Escape returned focus to Choose. The same Event sequence worked there. |

**Commands.** Burn at Courtyard, Director’s Office or Briefing Room forfeited the grant, emptied the hand and returned the actor to Washington. With a Suitcase instead, the same grants waited at seven cards and zero tokens for one, one and two protections respectively. Security and Holding Cells led to Tracked in Europe and Asia respectively. End actions from Front Room, Gatehouse, Barracks and Greenhouse cost 1, 1, 1 and 2 scratches. The corresponding Suitcase uses prevented all four losses. HQ Office and Cold Storage returned without loss.

## Objectives and retirement

Commands from Mission took the first completion. For each parallel failure move all but one card from the back of the Player deck to discard using `removePlayerDeckCard`, end actions, attempt the draw and Continue. These are the relevant readings among the full debrief sequences.

| Mission | Completion | First timeout |
| --- | --- | --- |
| June | Three Neutral → 104 → 79, Mexico City | 183 removed Safehouse |
| August | Three Neutral → 123, file 64 or 65, Leningrad | 142 removed HQ before 215 |
| September | Three Cities → 182, Novosibirsk | 145 retained PEARL |
| October | Three → 180, Novosibirsk and checkpoint offer | 217 retained PEARL |
| November, both | Four → 102, distribute tokens from Manufacturing | 235 |
| Sealed November, Langley | Three → 226, still in Cold Storage | 130, no contact prompt in this start |
| December, both | Five → 107 → 41, Novosibirsk | 196 |

On separate first July, September and sealed December starts, the presentation placed the 70–71, 72–73 and 74–75 destruction steps before the first Legacy draw. See the earlier [physical tears](summer-check.md#site-retirement-recheck), [retry losses](november-check.md#results-from-commands) and [Collective Manager](autumn-check.md#integrated-recheck-of-protected-room-rewards) checks.

## Verification boundary

Ran `./scripts/recording-coverage.ts` on each of 12 downloads separately because the starts share histories. All 35 commands replayed to their own end saves. Nine shared, three entry/exit/Undo, three overlaid Records, 15 across the eight room saves and five in a separate Decryption Book fork starting after the Baghdad discard. The staged runs overlap. It excludes the graph sweeps, September presentation, UI gestures and old campaign results.

Passed `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (190 passed) and `bun run build` (chunk size warning). No new tests. Samples establish board selection and focus, without measuring camera transforms or frame rate. The preview sometimes paused between frames. I did not repeat reduced motion, judge audio quality, simulate packet loss, play an earned campaign, point through every route or audit all accessibility states. H01–04 remain for lead disposition.
