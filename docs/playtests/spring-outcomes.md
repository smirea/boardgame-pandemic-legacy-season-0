# March retry and May escape · December 13, 2026

Campaign spoilers. M03, M05, G07, E10 and E11 on `26d4c1c5`. Both failures reached the expected next decision. No product defect reproduced in these paths.

## Controlled starts

Use three default players and seed 42 in [createMilestoneScenario](../../packages/game/src/scenarios.ts). Clone the turn-one world before changing it. Wrap each in `toSave` with a fresh `createRecording` and zero commands. Import the JSON in Table & Turns via Backup → Resume first, then independently on the poster via Continue → Import a backup → One screen.

- **March** · `march-medusa`. Keep Mexico City on top. For each remaining Player card in order call `removePlayerDeckCard` and append its ID to Player discard. Leave both missions open.
- **May** · `may-morris`. Swap Player deck offsets 1 and 5 within the first pile so Hanoi precedes Escalation 1. Keep Johannesburg. Add a lead at Istanbul and debit one Pursuit token. Call `placeCheckpoint(game, "istanbul", "kiev")`. This prevents one Soviet arrival and leaves other routes open. No alteration to objectives, decisions or the Threat deck.

## March · a discard before the report

End actions → End mission → Begin debrief. The deck could not supply two cards. Both objectives were unresolved. [161](../game/records/debrief/161.md) came before [225](../game/records/debrief/225.md). On a live reload at 225 the same instruction returned with Continue focused. In the [disclosed world](../../apps/ui/src/lib/session/presentation.ts) of that save, index 0 still held Manila under Manufacturing. At 1 it was in Player discard and all three current aliases still had zero marks.

Enter selected the first foil, Enter confirmed it and Continue moved to the next holder. The three mark frames at indices 3, 5 and 7 showed cumulative scratches of 1/0/0, 1/1/0 and 1/1/1. Carter and Bennett cleared. Mercer showed Discard. Reload at Bennett's Confirm scratch restored Scratch cover mark 1 without undoing Carter. The fourth, unseated passport stayed untouched.

The log listed each loss once. The table switched to Agent 3's hand. List discards → Peking → Confirm produced a discard decision by p3. Peking followed Manila in Player discard. Only then did the Failing report show both failures, unchanged funding 10, zero incidents and a second March attempt.

1. Drew [03-07](../game/records/legacy/03-07.md), then [03-08](../game/records/legacy/03-08.md). Pressed the page 8 sticker from A and put away pocket 13. Drew [03-09](../game/records/legacy/03-09.md). One Quiet Night joined the unlocked pool. Discretionary Budget retained three boxes.
2. Placed Gunbrella on Dr. Carter for two and Black Book on Dr. Mercer for one. Both showed Sold out. Remaining fell to zero. Finish upgrades → Confirm finish led to Replay March.
3. Briefing complete → Set up the board, without another Legacy draw. Nine flips from Riyadh through Osaka, three Infections in discard, ten default Events, zero discretionary boxes spent. Shuffle and deal → Begin turn. One Quiet Night was available but outside the ten selected Events.
4. The retry showed OPS 50, five possible cities and Prague 0/2. Sydney was face down under 03-02. Manila and Peking were back in the 53-card Player deck at zero-based offsets 22 and 27. Each Allied alias retained one scratch. Black held Gunbrella, pink held Black Book and green had neither. The March reading history contained 03-01 through 03-09 once each. The turn-one world matched after reload.

The two live turn-one worlds matched each other. Drove Agent 1 to Atlanta at 1440. With three actions left, hovering the unavailable Acquire targets order named [Oversight Required](../game/records/operations/i40.md) and the Washington requirement. The old restriction was still in force.

## May · count the leads before returning them

End actions, draw Hanoi and Escalation, advance the marker, draw the bottom Threat and intensify. The forecast had warned that six placements would fail despite ten in supply. Choose Spread pursuit. During [202](../game/records/debrief/202.md), press Escape to inspect the board. The failed objective's inspection gave the status without a city list. The map and log supplied the detail.

| Moment | Board and status | Pursuit / Checkpoint in supply |
| --- | --- | --- |
| Before spread | Johannesburg and Istanbul, checkpoint on Istanbul–Kiev. [05-03](../game/records/legacy/05-03.md) active. | 10 / 11 |
| 202, including after reload | Eight runners. Baghdad, Cairo, Prague, Rome, Khartoum and Leopoldville joined the original two. Kiev blocked. The log named Prague as the Soviet destination. Failed, Turn paused. | 4 / 11 |
| Escape back, then Enter on Continue | Runners and checkpoint returned together. Still failed. Other two objectives active. Draw threat · 2 left received focus. | 12 / 12 |

Counts during the reading use the restored presentation's disclosed world, not the already resolved underlying save. At both sizes the settled decks showed 51/54 before and after Continue. Agent 3 held four cards. Escalation 1 was in Player discard afterward. Seven recorded commands through both sides of the reading, zero Threat draws this turn and two left after return. Reload after return kept the same decks at 1728. In poster Replays at that size, End → Step back → Escape showed the eight leads and checkpoint at 7/8. Escape → Step forward returned them at 8/8 without another draw.

## Scope and verification

Ran the production build with `bun run start` on worktree port 24241. Both paths ran in One screen at 1440×932 with motion and 1728×1117 with reduced motion. Used Enter for the focused draws, marks, filing steps and reading advances, plus pointer choices. Sampled document heights matched each viewport. Debug May ran at 1440. Debug March reached the retry flips there, then the background preview stalled between paints. Repeated March in disposable Chrome at 1728 through Begin turn. No continuous timing, voice, shared-room, natural campaign or second May attempt claim.

Read the private browser saves from IndexedDB. Ran `./scripts/recording-coverage.ts` separately on March through the retry lobby (9/9), both new retry recordings (12/12 each), and May during and after 202 (7/7 each, overlapping). The commands cover engine transitions. The screen checks above cover presentation and input. Build, lint:ci, lint:design, lint:arch, typecheck and test passed with 222 tests.

## May · every Soviet destination

On the built parent `8421de8a`, repeated the May start above in Table & Turns. The spread listed all six placements but the failure named only Prague. Exported the seven-command backup before editing. The game pack identifies Baghdad, **Cairo** and Prague as Soviet. To isolate the two-city finding, also put a checkpoint between Istanbul and Cairo.

Ran both starts in the rebuilt Table first and then in separate One screen copies. End actions, both draws and all four Escalation choices reached 202. The spread marks each Soviet placement once. The objective names those cities in placement order.

- 1440×932 with motion and two checkpoints. Baghdad and Prague appeared in the failure. Cairo and Kiev appeared only as blocked. Escape showed the board. Return to the briefing and Continue focused Draw threat with two left. The new replay showed both names during 202 at 7/8 and after Step forward at 8/8.
- 1728×1117 with reduced motion and one checkpoint. Baghdad, Cairo and Prague appeared before and after reloading 202. Continue restored the same draw control. Document height matched the viewport at both sizes.
- In engine copies with zero, one and two tokens available, the shortage stayed visible. Only the placed Soviet cities were named, respectively none, Baghdad, then Baghdad and Cairo. Blocking Baghdad and Cairo with ample supply left just Prague.

The coverage CLI verified 7/7 commands on each of the original and two new backups. Engine replay ended with 12 Pursuit and 12 Checkpoint tokens in all three. Historical verification selects the original wording for the recorded spread only. In the old poster replay at 1728 the [reconstructed 202](../../apps/ui/src/lib/session/presentation.ts) uses today's three names at 7/8. The stored frame at 8/8 retains the original Prague-only reason. No save, command or cue format changed.

Zero new bindings. Spread pursuit still moves leads from supply to the reached cities. Continue returns leads and checkpoints to supply. Reload and seek restore the selected side of the reading. All six checks passed with 223 tests. No network session or earned campaign used.

## When both failure conditions apply

On top of `c78581c3`, I staged the Istanbul and Johannesburg spread with the Kiev checkpoint, adding eight leads in eastern Asia and the Pacific and returning eight fewer to supply. The staged position passed the engine's integrity check. It required twelve tokens with two left. Before the correction, the warning stopped at “Short by 10”. The two Soviet cities were missing.

In the built Debug Table and One screen at 1440×932 and 1728×1117, Orders and the opened Interrupt the Soviet Delivery objective both showed “Objective fails · Short by 10 · Reaches Baghdad, Cairo”. Spread pursuit followed by Escape to inspect the board confirmed the same cities in the log. The document stayed within each viewport. This changes the two existing labels only. Placement, debrief order, motion and recordings are unchanged.
