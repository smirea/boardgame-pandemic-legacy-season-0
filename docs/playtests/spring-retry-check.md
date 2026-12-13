# February and April retries · December 12, 2026

Campaign spoilers. Partial M02, M04, G07 and H08 on `cf9de0fc`. Both shared retries reached **2/2**. The two findings below concern reconnect focus and the printed stock. The named Infection, exposure and Bug changed once each.

## Findings for the lead

- **Guest loses keyboard focus when the host reloads.** At [175](../game/records/debrief/175.md) with the Lagos peel focused on both clients, reload only the host. After reconnection the host still has Peel. The guest has an enabled sticker but focus is on the document body. Enter did nothing. The guest could drag the sticker. Reproduced at [208](../game/records/debrief/208.md) with the Paris Bug, where a guest click worked. Reloading the guest itself at the São Paulo peel returned focus to Peel. Compare the [briefing focus targets](../../apps/ui/src/lib/game/Campaign.svelte) with [map load and sticker focus](../../apps/ui/src/lib/packages/Exposure.svelte). No lost or repeated step.
- **April uses February's blank.** On the tear in Table & Turns, both slips loaded [02-06](../game/records/legacy/02-06.md) (`ff910e2efc70-4.webp`). The tiny printed code differs from the April stock [04-16](../game/records/legacy/04-16.md) through [04-18](../game/records/legacy/04-18.md). The [catalog](../../apps/ui/src/lib/cards/catalog.ts) uses one blank per intensity. Both faces correctly showed the written city and no starting number. The discrepancy is limited to the print.

## Reproduce the two starts

Use [milestones](../../packages/game/src/scenarios.ts) `february-play` and `april-play` independently, three default seats, seed 42. On a copy of turn one move all but the first Player deck card to discard with `removePlayerDeckCard`. End actions, draw, then continue with both objectives unresolved. Open the February briefcase at 14 and take 19. Finish upgrades without purchases. Start attempt two, flip nine, confirm the default ten Events, choose Allied when offered and begin the turn.

For a stop inside a command use adjacent [recording frames](../../packages/game/src/record.ts), [presentTransition and saveCampaign](../../apps/ui/src/lib/session/presentation.ts), and the recording through that command. Import the JSON via Backup → Resume in Table & Turns or Continue → Import a backup on the poster. The Live starts before the Legacy draws were index 4 of February's briefcase decision and index 15 of April's first debrief, zero-based.

For each action rehearsal start a fresh recording from a copy of that retry's first turn. Put Neutral 1 and 2 in Lagos or São Paulo via `game.teams[id].city`. Put Allied 1 in Toronto in February, Allied 1 and 2 in Paris in April. This skips travel and team assembly. The earlier failures and deals determine the cities, cards and objectives. These are synthetic histories, separate from earned play.

## Replacement and setup

- **Table & Turns first.** From April's deck loss, followed 156 through three exposure presses, then [193](../game/records/debrief/193.md), pocket 44, six Centers and six Bugs, and the Center alone in Paris. The report showed Failing, funding 10 and a second attempt. Opened 11, 16 and 18, tore both old objectives and drew 86 and 87. Also resumed 175, [170](../game/records/debrief/170.md) and 208 separately and completed their physical steps with Enter.
- **Live February, one screen.** The earlier engine path was 169 → 46 → F → three infections → 149 → 14 → 19. Drew [02-09](../game/records/legacy/02-09.md), opened 12, filed 715 and 405 and read [163](../game/records/debrief/163.md). Only Disrupt the First Trial tore. Drew [85](../game/records/operations/ops-85f.md), then Diversion. Forfeited nine points, tore Cash and opals and replayed February. After nine flips and the deal, Scientists remained alongside quarantine. Toronto was hidden. No Infection in Threat discard. The downloaded turn-one world matched the staged one before team placement.
- **Live April, shared.** Before drawing [04-21](../game/records/legacy/04-21.md) both clients offered a Legacy back. The guest opened and put away 11, 16 and 18 in order. Two liability groups and two Visas preceded [227](../game/records/debrief/227.md). That reading named 86 and 87. The tear showed Disrupt the Second Trial above Bug Control Center. Reloading the host after one Enter left the pair intact and unarmed. Two Enters tore the stack. The Operations back preceded each face. Sampled accessibility trees at the Legacy draw, 04-21, sealed 11, the Visa reading, 227, tear, Operations back and [86](../game/records/operations/ops-86f.md) showed no later objective face or Event name. [87](../game/records/operations/ops-87f.md) followed 86, then Undocumented Actions and Extended Time. Two people confirmed the budget, forfeited three points and started the retry. Nine flips, 10/10 funding, three Allied aliases and Begin turn produced the same world as the staged deal except for alias selection order (2, 3, 1). Nine cities and all six infections were in Threat discard. Paris still had its unbugged Center.

## Shared actions and interruptions

Two disposable Chrome profiles on the built app and worktree relay, host 1440×932 with motion and guest 1728×1117 with reduced motion. The host took Agent 2, approved the guest for Agent 1 and covered Agent 3 with guest approval. Reused those assignments on the other shared starts. Agent 2 spent one action per acquisition. Both clients saw the same readings and results.

| Stop | What the players did and saw | What the downloaded game kept |
| --- | --- | --- |
| 85 → 175 | Confirmed Lagos. Guest armed the tear locally. Host used Enter twice. Both saw Destroyed before Peel. After the host reload the guest dragged the sticker away. Three actions remained. Acquired Scientists, read 191 and drew 77. | Lagos City still in Player deck. Only Cairo and Leopoldville Infections remained. Toronto entered Agent 2's hand. |
| 86 → 170 | Confirmed São Paulo. Guest advanced the reading. Enter then Escape disarmed the tear. A 55 px downward pull reset. A 220 px pull tore the written slip. A short peel returned to the map with Try again. Guest reloaded at Peel. Host pressed Enter to remove the sticker. Three actions remained. | São Paulo City still in Player deck. Five Infections in campaign and Threat discard, including Lima and Santiago. |
| 87 → 208 | Acquired the existing Paris Center. Only the Bug was loose. A missed drag returned to the backing. Reloaded the host at the press. Guest clicked the Bug. Both saw 2/2. Both voted to debrief and saw funding 10 → 9. | The same Paris Center was bugged. No new Center press or change to the other five infections. |

On another 1728×1117 Live copy with motion, reloaded shortly after confirming the São Paulo tear, then during the peel and Paris press. Reached Peel, the three-action table and the 2/2 result respectively without repeating a gesture. Separate engine continuations from the two shared results, with no purchases, reached March and May at funding nine. The removals persisted and Paris remained bugged in May.

### Measured movement

Following the [motion inventory](../design/motion.md), sampled bounding rectangles on animation frames in both windows. Numbers are rounded viewport centers in CSS pixels. For a tear, tracked the left half. For a sticker, tracked the loose button until it rested or hid.

| Object | Host start → intermediate → last visible | Reduced guest |
| --- | --- | --- |
| April objective pair | (720,470) → (640,484) → (631,487) | Two poses, intact and torn |
| Lagos Infection, keyboard | (720,475) → (644,489) → (636,492) | Two poses |
| São Paulo Infection, drag | (720,475) → (674,479) → (636,492) | Two poses |
| Lagos exposure | (675,395) → (857,430) → (1063,469) on backing | Lifted under pointer, then backing |
| São Paulo exposure | (675,396) → (1024,462) → (1063,469) on backing | Map then backing |
| Paris Bug | (1063,469) → (700,401) → (674,396) over Center | Backing then marked map |

## Replay and limits

In poster Replays, stepped through February at 1728 and April at 1440. Each showed reading → intact Infection → destroyed → peel → removed → table. Stepping backward through the Paris filing returned to the loose Bug and stepping forward marked the Center again in replay. In the [disclosed worlds](../../apps/ui/src/lib/session/presentation.ts), the Infection disappears at destroyed, the exposure at filed. Paris changes to bugged only at its own filed step.

Ran `./scripts/recording-coverage.ts` separately on the two failure-through-setup recordings (19 and 21 commands), Live setup downloads (12 and 15, overlapping the staged paths), shared wins (two each) and engine continuations (four each). All verified. JSON round trips through [parseCampaignSave](../../apps/ui/src/lib/session/backup.ts) and resume preserved the presentation index and disclosed world. The final [replay frame](../../apps/ui/src/lib/session/replay.ts) at each bookmark matched the moment and disclosed world. Checked 46 + 42 positions through staged setup and 8 + 8 from shared wins, 104 total for those four recordings.

Also checked [114](../game/records/debrief/114.md) from `march-medusa` with one Neutral in Manila and two Soviet teams in Prague. Acquired both objectives in the engine, resumed 114 in Table & Turns and Live at 1728, selected Leave all agents in place and confirmed. Both reached 2/2. The Live backup verified all three commands and retained 18 agents.

Ran `bun run build`, `bun run start` on worktree port 38241, `lint:ci`, `lint:design`, `lint:arch`, `typecheck` and `test` (190 passed). Build warned about large chunks. No document scroll on sampled screens at either size. Local signaling, muted browser audio and controlled starts only. This does not evaluate Step 1 funding timing, natural campaign play, voice or WAN behavior.
