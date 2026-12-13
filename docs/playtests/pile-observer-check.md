# Watching the piles from Decks

December 13, 2026 · E10 E11 H06 B05–07 V04 · Full spoilers

On `ff4c9520` a seated peer opened Decks before Agent 2 pressed Intensify. At 73 ms East Berlin was moving. The Threat pile and menu still said 40. Field supplies said 49 and Player discard said 1 even though the Escalation was still face up. The pile reached 49 at 315 ms and the Escalation landed at 663 ms.

The [Decks inspection](../../apps/ui/src/lib/game/GameTable.svelte) now reads the same visible stock as the piles. This covers both deck totals, both discards, Game End and the separate face-up slot. Turns of supplies, draw probabilities, risk, Threat level and the permitted peek count still come from the engine's player view. A partial draw matters to the turn estimate. No new control, animation, timer or access to the hidden order.

## Rehearsal

Built with Bun and served with `bun run start` on the worktree port. Used fresh Chrome contexts and synthetic three-seat milestones at seed 42. No earned save. For each of the three positions below I used full-view Table & Turns, One screen, a second browser in a local room and Replays. Each ran at 1440×932 and 1728×1117 with ordinary and reduced motion, 48 forward runs in all.

- **August.** From `august-soviet` follow `advanceThroughMonth` to the first Intensify, 34 in the deck and 24 discarded. Move the first six discards to the bottom of the deck and set its single stratum to 40. Move the first four and last five remaining discards to Game End. This leaves nine Infections topped by East Berlin. Keep Agent 2's actual Escalation decision.
- **December.** From each of `december-cia` and `december-sabik` move the first Infection and first City out of Threat discard into Game End. In the original put Cairo above Algiers. In the sealed branch put Algiers above Manila. Stage Player deck exhausted with no objectives completed and the over stack. Continue as p1. Save the last reading of that transition with `saveCampaign`. These seeds supplied Algiers as the first Infection. Both starts and both outcomes passed `violations`, as did August.
- Record the one command per position with `createRecording` and `recordGameStep`. Import all three as pending replays on a fresh lobby. Save and leave, then open Replays. For August open Decks at 0/1 and Step forward. For December use End, Step back to 18/19, Step forward and open Decks as the warning clears.
- In Table and One screen press Enter on Intensify or Continue, then open Decks with Enter. In Host online claim Agent 2, join by room code, request Agent 1 and approve. On the peer use Escape to inspect the board during the December warning. Open Decks on the peer before the host advances.

## What landed

Sampled the flight ID, exposed pile names, Threat deck accessible count, menu, panel, focus, board canvas and document dimensions on animation frames. Across the forward runs there was one viewport-wide canvas, at most one moving card and zero document overflow on either axis. No unexpected face or known-card control appeared in the inspection. Times below are milliseconds from starting observation just before the host's keypress. Each pair gives 1440 first, then 1728.

| Peer observation | Ordinary | Reduced |
| --- | --- | --- |
| August, Threat reaches 49 | 347 / 317 | 42 / 48 |
| August, Player discard reaches 1 | 680 / 666 | 42 / 48 |
| Cairo lands, Algiers lifts | 1022 / 1030 | 299 / 296 |
| Algiers lands in reserve | 2088 / 2097 | 668 / 667 |
| Algiers returns first, Manila lifts | 1030 / 1032 | 298 / 287 |
| Manila lands on Threat discard | 2144 / 2204 | 674 / 662 |

In August the discard emptied on lift. The menu and open panel held 47/40 with Escalation faceup through the East Berlin flight. At 47/49 the Escalation lifted and its label cleared. Reduced motion resolved both by the first changed frame. In December Game End went 2 → 1 → 0 on departure. Threat discard went 24 → 25 on the city landing only. Both decks stayed at 57/39. Annual review followed the second landing once. Replay reached 19/19 with the same exposed cities. In replay the last flight ended at 2.12–2.16 s ordinarily and about 0.68 s reduced.

## Interruptions

- In Table at 1440 press Draw threat before Intensify finishes. The open panel followed 40 → 49 → 48, with Leopoldville lifting after the Escalation and reaching Threat discard at 1.76 s. On the unstaged August turn-three draw the panel showed 48 player cards while the first card traveled. First draw · Escalation appeared only on landing. Escape returned focus to Decks. Drawing New York left 47 cards, 23 turns and one face-up Escalation.
- Repeated all three replay advances at both sizes and motion settings with Step back during travel or just after the instant reduced August return. Each restored the original exposed piles and cleared the flight. During rewind I also saw outgoing inert pile buttons briefly overlap their replacements in the DOM. In a separate August sample this lasted one animation frame with one board canvas and one non-inert pile set. I did not establish whether both button layers painted. No persistent duplicate remained.
- At both sizes reloaded the peer about 120 ms after host input, in August under both motion settings and in December with original ordinary and sealed reduced. No flight replayed on rejoin. August reopened at 47/49 with one Player discard. December restored the final review at −690 or −700. On the last sealed rejoin Inspect board → Decks showed 25 Threat discards, Manila on top and Game End empty.

All six Bun checks passed, including 219 tests. These checks used local rooms and synthetic recordings. They do not measure remote latency, every Forecast permutation or a full campaign.
