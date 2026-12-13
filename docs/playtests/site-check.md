# Infiltration at the table · December 12, 2026

Full spoilers. H01–04 and the infiltration parts of B03, E05, E12 and V03. Integrated build `1c26c47`. Four-seat rehearsals, seed 42. These starts supply the approach, hand or pending choice. They establish local outcomes and recovery only. No earned campaign, natural path through every room, audio judgment or claim that the wider checklist rows are complete.

## Findings for the lead

**Two positive examples are blocked in Debug → Infiltration.** Select Rule R, Computer and No computer under PEARL. At 1728×1117 the Entrance–Gatehouse wall showed **6 + 5** in all three. Santiago 5 lacked 6. Osaka 4 with the device also lacked 6. Without it Osaka lacked both. The first two examples in the [earlier rehearsal](room-check.md) no longer demonstrate successful crossings. The [fixture](../../apps/ui/src/lib/debug/infiltration.ts) fixes the hand but depends on the shuffled wall.

I isolated the cause by exchanging only the symbols in slots zero of p-e1 and p-e9, leaving **Neutral + 5** at Gatehouse. In Continue at 1440×932, Santiago alone opened 2, and Osaka alone opened it with the [device](../game/records/tile/1d586d.md). Each retained its one card. Without the device the door identified missing 5. This matches [Rule R](../game/records/pearl/piece-5f0011.md). A stable example needs a mixed wall in all three scenarios. No game rule change indicated.

**Crowded and Observe place people in two places.** Neon spotted the contradiction in both PEARL captures. Crowded places Agents 2–4 in Entrance but leaves their status strips in Washington and their aliases Allied. The same setup error affects the three inactive seats at HQ and Safehouse, and Agent 2 at Gatehouse in PEARL Observe. The fixture sets the room without the site city and required affiliation. The save parser accepted the inconsistent PEARL start. For the layout recheck I set all four locations to Novosibirsk and all four active aliases to Soviet in a separate Crowded save. Both sizes then showed matching city strips and four faces in Entrance. This is a layout stress case. Rule V normally returns the actor after their turn.

**Langley’s Wrong alias fixture allows entry.** The scenario leaves the acting player Allied and offers Enter Langley. For the actual refusal below I used a separate save with the actor outside in Washington and explicitly selected Neutral in the staged state.

## Reproduce

Run `bun run build` and `API_PORT=38641 bun run start`. Use two fresh, isolated Chrome profiles at the same loopback origin. Use the [site fixture](../../apps/ui/src/lib/debug/infiltration.ts) and [game exports](../../packages/game/src/index.ts). Save the world with `toSave`, attach a fresh `createRecording` of that save, then use the poster’s Continue → Import a backup → One screen. Use Host online for the shared case. Inputs below were on the built game except where marked as commands or workbench. Each row can start from a separate save.

- **Approach** uses the destination room and the named edge. **Deal** puts the right alias outside. **Visit** starts after entry. **Mission** supplies the objective room. **Crowded** puts all four faces in Entrance. Checked both 1440×932 and 1728×1117 across the run, with no page scroll in the sampled game views. Both crowded sheets kept all four named occupants, the folds, neighboring security, hand, log and actions visible.
- **Commands** used a fresh session from each parsed save. Dispatch the first matching option for the decision owner or active seat, append with `recordGameStep`, check `violations` and parse the saved result. For each edge use both destinations. Unlock before traversal where required. For each choice room take the first grant, then separately decline if offered. For each mission take the first legal completion. For timeout leave one Player card by moving cards from the back to discard with `removePlayerDeckCard`, end actions, attempt the draw and continue to debrief. These runs stop at the resulting decision or phase.

## Movement, doors and control

[Rules P–S, U and V](../game/rules/rulebook.md#enter--exit-infiltration-site-p) govern entering, revealing, paying and getting out. Safehouse dealt three symbols, HQ seven, PEARL nineteen. On the sealed November deal four PEARL symbols were already up and Langley had eight backs. See [both supplies](parcel-check.md#table--turns) and [the shared pool and retry checks](november-check.md#immediate-setup-on-the-sealed-route).

- Allied in Novosibirsk saw Enter disabled and the Soviet requirement on Entrance. Returned to map with four actions. Soviet entry from Blueprint exposed 6 + 5 and Asia, blocking Undo. From the map Leave site cost one more action. Undo returned the pawn to Entrance with three actions, with the earlier reveal still locked. Separate command refusals covered the wrong affiliation at each site, including Neutral at Langley.
- At 1440, held Enter on the Safehouse Front Room payment with Kiev. One move, three actions left. From Front Room at the same size revealed Baghdad + Johannesburg and retained seven. Completing Basement then discarded Manila, Lagos and Bangkok. Read 104, drew 79 and returned to Mexico City with four cards. At 1728 chose Algiers over Bangkok alongside Prague and Mexico City to reach HQ Office. Seven cards and one new Action token.
- [Dossier 47](../game/records/pearl/piece-413ef0.md) supplies Area 1. The [September opening](autumn-check.md#built-interactions-and-limits) covers that delivery. Here the deal had only 1 open. In separate live approaches read all thirteen subsequent areas. From Entrance revealed Shanghai + Santiago through a wall token to 2 after cancelling the room order. Other corridor arrivals used London for 3, Novosibirsk for 4, Mexico City for 5, Shanghai for 6, Delhi for 11, 12 and 13, and Istanbul for 14. Tunnels reached 7 and 9. The paired approaches below complete the set.
- For 8 start at Monitoring Room using p-e10 toward Records, add p-h3, subtract one tunnel and put the first two Cities from the deck into discard. For 10 use Two routes at Laboratory. Select the **sealed door** and pick Corridor or Tunnel. Revealing Istanbul on all four branches gave these results. The route sheet used the number until the shared reading. Continue showed the chosen room with Undo disabled.

| Door | Corridor | Tunnel |
| --- | --- | --- |
| [8](../game/records/pearl/8-ba32bf.md) | 1440 · Records, +1 Action token | 1728 · Archives, mandatory recovery |
| [10](../game/records/pearl/10-07228e.md) | 1728 · Director’s Office, no City discards | 1440 · Medical Ward |

All five hatchways took Novosibirsk + Buenos Aires for exactly ten, then a separate action to reveal one retained City. Gatehouse → Monitoring used Istanbul. Barracks → Holding Cells, Monitoring → Archives, Medical Ward → Laboratory and Greenhouse → Laboratory used Shanghai. In the command check, nine alone, a duplicate, an unheld Tokyo and traversal before unlock all failed. With the actor placed in each room and adjacent security exposed, `reject` refused all 240 directed nonadjacent pairs within the four sites, including opposite sides of 8, 10 and 11. The [November retry](november-check.md#infiltration) separately follows a tunnel across deals.

**Two clients.** Host at 1440 claimed Agent 1 at Gatehouse and approved the 1728 guest for Agent 2. Two other seats stayed away. The guest inspected the map with Lima and East Berlin while the host paid for p-h1. The guest stayed on the map at three actions, returned to the blueprint and saw the tunnel to Door 7 disabled for them. All four projected logs named Door 7 before entry. The guest advanced the shared Monitoring reading. Only the host could turn tokens. After revealing Entrance–6 as Asia, reloaded guest then host. Both recovered their roles, Asia and one outstanding flip. The host turned 3–4 Soviet. Both showed two actions. In a separate solo run reloaded between unlocking and crossing, then inspected the map and reloaded between flips. Same result.

## Rewards, penalties and the clock

All eight room choices were taken in the client. Command forks accepted all seven available declines. Archives had no decline. Exhausted fixtures offered none of the eight grants. See the [earlier shortfall and burn checks](room-check.md#neon-follow-up-on-e8f23a3) and [protected rewards](autumn-check.md#integrated-recheck-of-protected-room-rewards).

| Source | Observed in play |
| --- | --- |
| [Loading Dock](../game/records/pearl/3-e4bda8.md) | Took Toronto, read [105](../game/records/debrief/105.md), opened 43, one Chronic Infection on pink. Two trial cities left and 8/7. [Repeated visits](autumn-check.md#loading-dock-and-persistence) cover prevention and Relapse. |
| [Control Room](../game/records/pearl/5-1fdf01.md) | Discarded Mexico City. North America Satellite destroyed. |
| [Courtyard](../game/records/pearl/6-84e5d1.md) | Scratched once, continued, two Action tokens. |
| Archives and Director’s Office | Map inspection then reload restored the Archives choice. Took Karachi with Enter to 8/7. Separate Visit with stock at the Office, one scratch then Buenos Aires + Rome to 9/7. |
| [Access Panel](../game/records/pearl/11-d2762a.md) | Swapped Asia and Europe between Entrance–Courtyard and Courtyard–7. The neighboring 8 stayed in place. The other room under 11, Manufacturing, paid one token on command entry. |
| [Armory](../game/records/operations/i15.md) | Revealed Rome + Shanghai. Confirmed a free Portable Computing Device on black Allied. |
| [Briefing Room](../game/records/operations/i16.md) | Chose One Quiet Night. Scratch 5 was clear, 6 required a discard. Reload restored the discard with the Event still absent. Discarded Baghdad, then received the Event at seven. |

At [Holding Cells](../game/records/pearl/9-595792.md) reloaded after the first clear mark, scratched the second and third, then applied Tracked in Asia. HQ Security triggered one scratch and a liability by command. Burn forks at Courtyard, Director’s Office and Briefing returned to Washington empty without the grant. Gatehouse mop-up scratched once before the first draw. At Greenhouse used Suitcase twice, reloading between choices. Returned to Novosibirsk with two boxes used and zero scratches. Command runs compared unprotected and protected Front Room, Gatehouse, Barracks and Greenhouse losses of 1, 1, 1 and 2 respectively. Office at HQ and Cold Storage returned without cover loss.

| Printed objective | Completion by command | First exhaustion and related evidence |
| --- | --- | --- |
| [June](../game/records/legacy/06-04.md) | Three Neutral → 104 → 79 | 183 removed Safehouse. [Retry 192](summer-check.md#integrated-recheck-of-the-june-retry). |
| [August](../game/records/legacy/08-03.md) | Three Neutral → 123 → choice of 64 or 65 | 142 removed HQ. At 1440 the one-card warning led to 0/3, 100 and four exposure stickers before 142. Reload on 142 continued to 215. [Reports](autumn-check.md#august-reports-and-evaluations). |
| [September](../game/records/legacy/09-04.md) | Three Cities → 182, back to Novosibirsk | 145 retained PEARL. [Retry](autumn-check.md#results-and-retries--recorded-commands). |
| [October](../game/records/legacy/10-02.md) | Three → 180, checkpoint offer | 217. [Exporter condition, flips and goggles](autumn-check.md#october-decisions). |
| [November](../game/records/legacy/11-04.md) and [sealed](../game/records/legacy/sealed-11-03.md) | Four → 102, token distribution on both | 235 on both. [Available stock](november-check.md#results-from-commands). |
| [Langley](../game/records/legacy/sealed-11-06.md) | Three → 226 | 130. [Contact loss and second miss 119](november-check.md#results-from-commands). |
| [December](../game/records/legacy/12-03.md) and [sealed](../game/records/legacy/sealed-12-03.md) | Five → 107 → 41 on both with LION’S TOOTH active | 196 on both. [Other objective orders](ending-check.md#reproduce-the-probes). |

**Delayed Records overlay.** Held Enter on Laboratory completion after the Medical Ward tunnel. One payment emptied the five-card hand. Reload on 107, open pocket 41, set aside the [sticker](../game/records/tile/f16e74.md). Agent 1 was outside with one action and six possible cities. On an independent p-e5 approach with 41 already opened, Shanghai reached sealed 8. Its reading showed the [replacement instruction](../game/records/tile/ac1b47.md) and unchanged Archives. Continue revealed San Francisco and gave zero tokens. See [the four mandatory flips](event-check.md#table--turns--one-screen) for the Decryption Book and [timed removal](summer-check.md#site-retirement-recheck) for the July, September and December Operations tears.

## Recording boundaries

Ran `./scripts/recording-coverage.ts --json` separately on each backup because these independent forks share campaign history. Each replay matched its own end save. Counts include overlapping checkpoints, the exit later undone and repeated approaches. Presentation gestures, inspections and refusals are outside the totals.

Neon independently verified the initial 148 backups and 210 commands. The first August timeout in Chrome was observation only. After review I repeated it at 1440, reloaded at 142 and downloaded the backup from Table menu before continuing to 215. Its three commands replayed to the deployment report with HQ removed. The reading cursor remained at index 9 on 142. The totals below include this repeat once. I reran all 149 files and verified 213 commands.

| Source | Files | Verified commands |
| --- | ---: | ---: |
| Built client downloads | 38 | 67 · 31 crossings, eight unlocks, two entries, two exits, two objective completions, eight room choices, four flips, one liability, one discard, two protections, three ends, one draw attempt, one Continue and one Undo |
| Command matrix | 96 | 110 · 62 crossings, ten unlocks, four entries and exits each, nine objectives, fifteen room choices, six ends |
| Extra forks | 15 | 36 · eight three-step timeouts, three burn choices, four protected ends and five protections |

All six passed on this build. Ran `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (179 passed) and `bun run build` (chunk size warning).
