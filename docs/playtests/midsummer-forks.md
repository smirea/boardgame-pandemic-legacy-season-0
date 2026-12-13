# June and August forks

Full spoilers for M06 and M08. Controlled rehearsals on `0052a80d`, following the [summer](summer-check.md) and [autumn](autumn-check.md) checks. These start from synthetic campaigns. No earned or private save was used.

## What still needs attention

1. **The board keeps the old blueprint and trial cards during debrief.** Lose all three August objectives as below. Mark the four cities at [100](../game/records/debrief/100.md), read [142](../game/records/debrief/142.md) and advance to 215. Press Escape and open Blueprint. Sabik’s HQ still opens in Leningrad with its security backs, even after a reload at 215. The top Player discard is still Diversion while Shanghai is already visible in Game End. In June, after 190 and 183, inspect at 111. The Mexico City Safehouse still opens, Buenos Aires tops Player discard and Madrid tops Game End. Neither site has a return gesture. The August tape transcript also calls HQ the safehouse, consistent with the archive but confusing alongside June.
2. **Focus misses the next sticker.** In those two Live inspections, return to the map, Escape back to the reading and use Enter to continue. Wait for the hidden target to reach Player discard. At 1440×932 in June and 1728×1117 in August the Center sticker was visible but focus was on the document body. In August Enter did nothing and Tab reached “Press Control Center sticker on Atlanta”. Debrief 187 handed focus directly to the Bug.
3. **Returning a Symptom leaves its face in the hand.** On June turn one, place Soviet 1 in Warsaw and use `giveSymptomCard` once for seat 1. As Agent 2 use Disrupt trial → spend one action → [206](../game/records/debrief/206.md) → Choose → Return Mild Paralysis · Agent 1 → Confirm. Inspect the board at sealed pocket 38. In Table at 1440 the old hand still included “Mild Paralysis · Agent 1”. The 1440 Live host claimed seat 1 and covered seats 2 and 3. A 1728 observer joined at the reading. Both showed 4/7 at the sealed pocket. Reloading the observer rejoined the same step with the same old hand. The host backup held Rome, Counter-Intelligence and Algiers. The [presentation](../../apps/ui/src/lib/session/presentation.ts) still projected the old four-card hand at every index 0–23 of the return command.
4. **Same-day replays are hard to identify.** Five August imports produced five indistinguishable “August · In progress” rows with the same turn, three names and date. The backup names would have distinguished them.

The first problem is visible in [disclosedWorld](../../apps/ui/src/lib/session/presentation.ts) on command 3 of each loss. At August index 10 and June index 26 the site and all four trial cards remain. They persist through 08-10 and June’s final ready screen respectively. The command endpoints already have no site and put the four trial cards immediately before Atlanta or Hanoi in Player discard. A matching backup alone misses the discrepancy.

## Reproduce the two losses

Use the [engine exports](../../packages/game/src/index.ts). For each month separately start `createSeatedCampaign(3, 42)`, dispatch p1 `BEGIN_JANUARY` and call `advanceThroughMonth` until the desired lobby. Start the game, take the first offered setup decisions, flip nine threats, confirm default Events, take the first available aliases and begin the active turn. Keep the actual deal, trial targets, team supply and site. Only shorten the Player deck for the losses. From the back, use `removePlayerDeckCard` and push each removed card to discard, leaving the first card alone. Start a fresh recording. End actions and draw once to exhaust the deck. Import this two-command backup and use Begin debrief.

| Stop | June | August |
| --- | --- | --- |
| First loss, 0/3 | Agent 2, Delhi left | Agent 3, Forecast left |
| Trial stickers in order | Warsaw, London, Istanbul, Madrid at 1 | Pyongyang, Baghdad, Riyadh, Shanghai at 2 |
| Debriefs | 190 → 183 → 111 | 100 → 142 → 215 |
| Failing retry | 116 → 66 and 89 | Choose Jellyfish at 08-10, then 212 → 68 and 69 |
| Turn one of retry | Quarantine Europe, Safehouse, bug Hanoi | Quarantine Asia, HQ, bug Atlanta |

For each retry finish upkeep for all three without spending and carry that lobby into a new recording. Use the same setup choices. The June and August deals here differ from the earlier summer and autumn rehearsals.

## Built table and Live

Served `bun run build` with `bun run start` on the worktree’s own port. Used full view in Table & Turns first, then the poster’s Continue → Import a backup → One screen, plus Host online for 206. Sampled document and viewport dimensions matched at 1440×932 and 1728×1117. Used ordinary motion and, for selected runs, emulated reduced motion in the private preview tab by overriding reduced-motion media query results in JavaScript and the loaded CSS media conditions. Reload restored ordinary motion. This did not exercise an OS preference change.

### June

- [190](../game/records/debrief/190.md) said four in the transcript and discard instruction. In Table at 1440 used Enter to open 38, put away eleven stickers, press G and C into the manual, draw 06-08 and the four-card stock and mark all four cities. At 1728 resumed at 190 and opened 38. In Live repeated the full sequence at both sizes. At 1728 with reduced motion, saved after Warsaw, reloaded at London and continued through Madrid to 183. Each press advanced to the next named city. At 1440 followed the last mark through 183 and 111 to the Hanoi sticker.
- [Rule C](../game/rules/rulebook.md) waited for the ninth opening threat. In Table set up the June retry and revealed all nine at both sizes, using reduced motion at 1728. In Live imported after eight flips and revealed New York at both sizes. Rule B logged ten face-up Infections, including six older zero-intensity cities. Rule C logged four +1s and the reserve went 16 → 12. Escape at Event funding in Table showed individual cube counts beside the four exposure marks. In Live at 1440 the August retry’s last flip gave fourteen Infections and four +1s plus four +2s, leaving 16 of 28 cubes.
- [187](../game/records/debrief/187.md) used the June retry deal with Soviet 1 and 2 placed in Hanoi, already a Center from 111. In both clients at both sizes, Agent 2 chose Acquire targets, spent one action, advanced the reading and pressed the Bug. No second Center prompt. The objective read Completed with three actions left. At 1440 in Table a second Enter during placement did not spend again. Live at 1440 used reduced motion.
- On the shared 206 fork above, the host opened 38, applied G and C, marked London, Istanbul and Madrid and tore one unused blank with Enter twice. The observer still saw Mild Paralysis at the tear. Both screens settled to 3/7 afterwards. The two host downloads each had two commands and exactly one returned Symptom. Replays at 1440 showed the stale fourth card again when stepping back from frame 27 to 26 and inspecting the board.

### August

- At both sizes in both clients, 100 directed the group to move **four** City cards. Enter pressed the four intensity-two marks in order and led to 142. At 1728 in Live reloaded on 215 and checked the blueprint again. The engine returned HQ to reserve, then dealt seven face-down tokens for retry. In edge order the first deal was 736 / 5 / 84 / 9, the second 573 / 4 / 62 / 1. These numbers are from the engine. Only the adjacent routes were needed at the entrance.
- On the retry move Agent 2 to Leningrad with the existing Soviet alias. Move Mexico City, Calcutta, Bogotá and Tokyo from deck to hand with `removePlayerDeckCard`. In Table and Live at both sizes entered HQ, chose Office and revealed Mexico City + Calcutta + Bogotá. Gained one Action token. Revealed Tokyo for Secret Annex. Complete mission → Khartoum, Riyadh, Mexico City → spend one action led to the Cooper memorandum. At 1728 reloaded Live there, advanced to the next line, drew 64 and 65, filed 64 and tore 65 with Enter twice. Back in Leningrad with four cards and one token. In Replays used End, stepped back twice to the tear, then forward to 13/13. The same four cards, token and filing remained.

For the following three separate copies use the **first** August deal. Set Agent 3 in Warsaw on pink’s Soviet page. Swap its occupation with the holder of the desired Soviet occupation when needed. For the drives transfer three agents and one cube from supply to Leningrad and give the indicated Symptoms from supply. No Contamination sticker. Used Table and Live at both sizes, including reduced motion in Live at 1440.

| Occupation | Action and observed result |
| --- | --- |
| Street Cleaner | With Mild Paralysis, drive to Leningrad. The log named three removals, agent reserve rose 15 → 18 and Difficulty Breathing joined the hand, 4/7 → 5/7. The cube stayed. |
| Red Army Doctor | With both Symptoms, choose the same drive. Selecting Leningrad committed the trip directly. All three agents stayed, both Symptoms went back, reserve 12, hand 5/7 → 3/7. No replacement Symptom. |
| First Assistant | Move Cairo and Moscow from deck to Player discard. Recover intel offered both. Took Cairo for one action, hand 3/7 → 4/7. A second attempt explained the once-per-turn limit even with Moscow left. |

## Verification boundary

Used `createGameSession`, `optionsFor` and `recordGameStep` for each staged branch. Ran `./scripts/recording-coverage.ts --json` separately on each embedded recording and save. Checked `violations` on the initial and subsequent `recordingFrames`. For each transition with moments, saved every index with `saveCampaign`, round-tripped JSON through `parseCampaignSave` and compared the resumed index and disclosed world to the original.

| Set | Backups matched | Commands verified | World frames | Presentation positions restored |
| --- | ---: | ---: | ---: | ---: |
| Two losses through upkeep, two retry deals, 187, 206, HQ through filing and three occupations | 10 | 54 | 64 | 140 |
| Live downloads, including intermediate saves and repeated prefixes | 21 | 63 | 84 | 312 |

The second row includes three June loss stops, three August loss stops, two June ninth flips, two Bug results, six occupation results, three HQ stops and two shared return stops. Counts overlap and include imported commands. Restoration checks compare the projection with itself after loading. They cannot establish that its timing is right.

Passed `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (194 passed) and `bun run build`. The loss-to-retry bridge through the replacements and upkeep is command evidence. These are selected built interactions on controlled starts. Natural reachability, voice accuracy, every animation frame, independent seated votes and a full campaign remain outside this check.

## Integrated retirements and Center focus

I reproduced the inspection and Enter sequence on `43c13166`. Sabik's blueprint still opened on 111 and 215. As the target card flew, focus went to the Orders heading. The base became inert under the sticker and the browser moved focus to the body.

In the corrected builds, on the first June and August losses from the reproduction above, a saved position and replay both showed four trial City cards in Player discard and four Infections in Game End by 183 and 142. The last City was East Berlin in June and Novosibirsk in August. Each site was still available while reading its instruction. Escape on the next debrief showed no Blueprint control. Reloading there kept the sites retired.

Rechecked in built Table and then One screen at both sizes. In One screen I inspected before and after retirement. Enter on 111 or 215 moved the target to discard and focused the loose Control Center at about 1.05 s. Enter pressed it onto Hanoi or Atlanta and reached Continue on the tally. Document size matched the viewport. Staged on local copies. The [shared D206 return](summer-check.md) and the [recording list](replay-library.md) have separate checks.
