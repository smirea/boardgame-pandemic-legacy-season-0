# Infection card stock · December 12, 2026

Campaign spoilers. Partial M02, M04, M06, M08, M09, G07 and A05. Reproduced the [spring retry finding](spring-retry-check.md) on `d39a0ee6` in the built Box & Dossiers and Table & Turns. The blank, the filed São Paulo card and both halves at Debrief 170 loaded February's `ff910e2efc70-4.webp`.

## Printed stock

The [Legacy archive](../game/records/legacy/) has 17 individual fronts. The [engine](../../packages/game/src/legacy.ts) issues them in five batches. A written card stores its city and starting intensity. The table has no record of which copy within a batch took each name. The [catalog](../../apps/ui/src/lib/cards/catalog.ts) shows the first original front in draw order from the matching batch throughout handling.

| Trial | Printed codes | Starting intensity | Representative scan in media/split |
| --- | --- | --- | --- |
| Africa | [02-06](../game/records/legacy/02-06.md)–08 | Unnumbered | ff910e2efc70-4.webp |
| South America | [04-16](../game/records/legacy/04-16.md)–18 | Unnumbered | 8ef8489d5a98-31.webp |
| Europe | [06-09](../game/records/legacy/06-09.md)–12 | 1 | 8ef8489d5a98-6.webp |
| Asia | [08-05](../game/records/legacy/08-05.md)–08 | 2 | cc2c7c586e0d-41.webp |
| North America | [09-06](../game/records/legacy/09-06.md)–08 | 3 | cc2c7c586e0d-29.webp |

Only the two unnumbered batches need the city region. For a stack with no city, the [destruction cue](../../packages/game/src/timeline.ts) carries the month of the trial before resolution. It survives a missing setup region because the cursor rebuilds the cue from the saved worlds. A standalone debug stack with no trial uses the first matching intensity in draw order. No deck inspection, new saved fields, input or motion changes. The [slip](../../apps/ui/src/lib/packages/InfectionSlip.svelte) uses only the front and waits for filing to write the name.

## Rehearsal

Used seed 42, three default seats and disposable local saves. For February and April, started at the play milestone, moved one team matching the last trial city's affiliation there and omitted the optional trial region to exercise older dealt objectives. Disrupted the trial and saved each handling position before changing the build. The two separate retry fixtures followed the [shortened deck procedure](spring-retry-check.md#reproduce-the-two-starts) with two Neutral teams at the quarantine target. Each recording begins immediately before the action.

- In the rebuilt Box & Dossiers, pressed São Paulo and Lagos with intensity zero, London at 1, Bombay at 2 and Havana at 3. The scan stayed the same as the name appeared. Tore two unused 3s as one stack. Table & Turns restored the São Paulo tear at both sizes with April's front in both halves. Also resumed June and August at the unused blank and September at Atlanta through the unused blank. All three showed their respective numbered stock.
- In One screen at 1440×932 and 1728×1117, pressed São Paulo and Lima, then tore one unnamed April slip. The log recorded both exposures and one lost blank. At 1728, reloading the armed blank returned to an intact, unarmed stack with focus on Tear. On the separate retry, Enter then Escape disarmed the São Paulo tear. After confirmation, reloaded while the left half was moving. Focus returned at Peel with no slip. At 1440, completed 170 uninterrupted. The table had three actions left and one quarantine entry. Also completed Lagos, Cairo and one February blank at 1440, then the separate Lagos tear and peel at 175. Both halves kept February's print.
- In poster Replays at 1728, sought to filed São Paulo and moved between intact and destroyed April blanks. At 1440, the retry reading had no slip. Seeking from intact to destroyed produced only two poses, then Peel showed the map alone. Seeking back restored an intact read-only April slip. No running package animations observed after seeking. Zero document overflow at both sizes.
- Compared the restored moment and disclosed world with the final frame of each bookmarked recording. All 20 pre-change February and April positions and 26 later positions matched. The later copies used a single covered city in June and August and a staged September deck failure with one trial card already taken into hand. These include six subsequent September destruction positions. Replaying each of the seven single-command recordings reproduced its final world.

Rounded viewport centers in CSS pixels sampled on animation frames, in accordance with the [motion inventory](../design/motion.md). Tear measurements follow the left half through separation. The peel ends on the backing before the map withdraws.

| One screen | Start → intermediate → settlement or interruption |
| --- | --- |
| 1440 · São Paulo exposure | (1056,406) → (615,400) → (536,400), then written |
| 1728 · São Paulo exposure | (1268,486) → (738,480) → (643,479), then written |
| 1440 · São Paulo tear | (720,475) → (670,480) → (636,492) |
| 1728 · São Paulo tear | (864,569) → (829,571) → (804,576), then reload |
| 1440 · São Paulo peel | (675,396) → (978,453) → (1063,469) |
| 1728 · São Paulo peel | (811,475) → (1174,543) → (1274,562) |

Ran `bun run build`, `lint:ci`, `lint:design`, `lint:arch`, `typecheck` and `test` (193 passed). The build warned about chunk size. Served the built UI through the worktree server entry with a private loopback binding. Synthetic starts and keyboard handling only. No earned campaign, remote peers, audio assessment or full natural playthrough.

### Checking the integrated issue and return

With the [spring retry start](spring-retry-check.md#reproduce-the-two-starts) and the two Neutral teams in São Paulo I loaded 170 at both sizes. The tear used the April 04-16 scan (`8ef8489d5a98-31.webp`) on both halves. In One screen, Enter from the reading, two presses on the tear and one on the peel returned to End actions.

Lab 9 combines a June trial with November play. Using the current campaign month to select the blank originally produced a 500 screen at the first tear. I kept the pre-correction two-command recording and resumed it on the tear in Table & Turns. In One screen I returned Mild Paralysis on the prior decision. Both paths gave the June intensity-one slip (`8ef8489d5a98-6.webp`) and the tear worked at both widths. New lab starts identify the trial by 06-03. Old starts retain their saved data.

Separately took the first matching team to the first site in June Infiltration (three seats, seed 42) and gave the acting player a Symptom. Disrupt, answer 206 with Return Mild Paralysis, confirm and inspect at sealed Pocket 38. The hand went from four cards to three without a Player discard. Before correction the Symptom remained visible at the pocket. Both Table & Turns and One screen passed at both widths. Five commands verified across the three disposable recordings. None of these rehearsals changes the earned route.
