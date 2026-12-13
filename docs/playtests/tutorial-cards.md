# Printed field notes · December 12, 2026

The integrated pass addresses the generic reverse and September trial condition. See the [current totals and follow-up](tutorial-check.md). The rehearsal below records the earlier branch.

Campaign spoilers. T04, B04, G01 and E01 on `tutorial-card-topics`, based on `28b9d24`. Read [AGENTS.md](../../AGENTS.md) in full on entry, on handoff and immediately after every compaction before resuming.

## Face audit

Loaded the [catalog](../../apps/ui/src/lib/cards/catalog.ts) through Vite with Bun. Evaluated both orientations of every entry, including the absent reverses. Compared each original side with its JSON transcription under `docs/game/records`, the Legacy and numbered Operations texts with the game pack, and the totals with [the print check](print-check.md). The notes columns count faces with at least one candidate before campaign filtering. They include alternate treatments and write-ins. A printed record counts once regardless of copies.

| Group | Entries | Original records | Printed sides | Front with notes | Back with notes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Cities | 48 | 48 | 96 | 48 | 0 |
| Events | 17 | 5 | 10 | 17 | 0 |
| Escalation | 1 | 1 | 2 | 1 | 0 |
| Satellites | 6 | 6 | 12 | 6 | 0 |
| Relapse | 1 | 0 | 0 | 1 | 0 |
| Threats | 48 | 48 | 96 | 48 | 0 |
| Infections | 48 | 0 | 0 | 48 | 0 |
| Symptoms | 12 | 0 | 0 | 12 | 12 |
| Temporary aliases | 4 | 4 | 8 | 4 | 0 |
| References | 4 | 4 | 4 | 4 | 0 |
| Operations | 42 | 42 | 84 | 33 | 0 |
| Legacy part 1 | 81 | 81 | 162 | 52 | 40 |
| Legacy part 2 | 53 | 53 | 106 | 29 | 25 |
| Legacy box 0005 | 16 | 16 | 32 | 7 | 7 |
| Archive extras | 5 | 5 | 6 | 4 | 0 |
| **Total** | **386** | **313** | **618** | **314** | **84** |

- All 25 alternate treatments matched their Legacy notes on both sides. These are 12 Events, 12 Symptoms and Relapse. Both Symptom faces print the hand rule. The only Legacy text difference was the unreadable placeholder on Trial Vaccine (06-14), absent in the pack. Checked all 48 Infection write-ins at intensities 0–3. The 17 blank originals teach exposure, with starting intensity only where printed.
- The 14 Soviet cities lead with the unrecorded flight, the 20 Neutral cities with the map and the 14 Allied cities with the use of a City card. Threats distinguish a draw from an Incident. The four temporary identities use their actual abilities and temporary cover rule. No generic Player, Threat, alias or numbered Operations backing returned a topic. Neither did any missing side, divider, STOP or PAUSE face. The four unused Escalation cells match the played card. The mod greeting stays plain.
- Checked the four starter sheets and every subset of eight stickers (1,024 combinations). Each sticker alone put its action first. The strip favors the last three applied in catalog order. The transcript retains all present actions. Treat belongs to the Allied specialization. It never appears as a ninth sticker.
- Regional unknowns on both faces of 00-03 and nine later searches lead with Identify. The special pools on 11-05, 12-05 and sealed 12-04 omit it on both sides. Acquisition, trials, pursuits, infiltration and replacement objectives lead with their respective actions. The reverse of 02-05 teaches exposure. Both campaign-ending 12-06 cards omit spending.
- Operations uses printed numbers for flavor lookup. Reports 60–65 and the offer on 76 stay plain. Restrictions 50–59 pair with their affected action. The six site halves include entry and their printed effects. Numbered intelligence slips link to the general debrief explanation. No answer, room location or result is supplied. The separate D157 decoy produced no rule terms.
- Scanned representative greetings, field agents, Sabik and Cooper alongside hostile placements and removals. Only board agents got the hostile symbol. Both faces of 00-05 and both versions of 12-02 stayed free of automatic rule notes. On 04-03 the two reserve cards survived flavor exclusion and the speaker’s mention of treatment did not. Checked the combined scanner for flags and extra capturing groups.

## Built rehearsal

Ran all six project checks. Lint, design, architecture, typechecking, 148 tests and the build passed. Vite warned about large chunks. Started the built app with `bun run start` on the assigned port 34241 and used a temporary Chrome seat with `./scripts/ui-playtest-cli.ts` on `/debug/tutorials`.

- At 1440×932, All notes → Reference → `threat/cairo` → Inspect card introduced Draw Threat cards. Hovering Incident and selecting Soviet agents changed the figure. Flip drawn card removed the panel and links. Checked state and the backing at 1728×1117. The City version of Cairo led with Flying into Soviet cities.
- At both sizes, turned 00-03 and 09-04, recalled notes by hover or Tab and Enter, used Forget tips and turned tutorials off. Flipping still worked without links. At 1728×1117, closing the panel and tabbing to Find a hidden target restored the regional cost without identifying the city. Both faces of 00-05 were plain. Sealed 12-04 offered no Identify. PEARL explained security without showing a hidden token.
- In the isolated January First turn, inspected Novosibirsk, the Find Agent Sabik objective and Intelligence → Coop’s Notes. The objective linked “unknown city in Asia” and kept the 11 possible cities. The filed questions had no hostile icon. In Field manual → Read text, hovered the affiliation phrases and Build Safehouse at both sizes. The Soviet destination explained unrecorded flight. Allied and Neutral cards showed the map comparison. No turn was taken.

## Integration observations

Reported two shared concerns to the lead. On this base the debug stage prints the front title beside a generic reverse, including with tutorials off. The notes themselves clear and the card renderer uses the generic backing. The shared Disrupt trials note describes the usual action. September’s all-remaining-cities condition should stay explicit when teaching 09-03. This was a catalog audit with sampled built interactions and a staged January turn. Live campaign timing and later unlocks still need integrated verification.

## Neon follow-up

Neon requested three corrections on `95e6b52`. The independent review confirmed the catalog counts and backing behavior. I narrowed the corresponding vocabulary matches and repeated the January Field manual checks at 1440×932 and 1728×1117 in a fresh built session.

- Page 6, Active teams, now opens Read the map for the Soviet city in the Cairo example. The same words in the reference sheet’s commercial flight restriction still explain unrecorded flights. The Novosibirsk card also retained that link.
- On page 16, “can cover a” in the sticker ruling and “evaluate your team's status” stayed plain. The surrounding surveillance terms and the actual Allied team still opened their explanations.
- Rechecked both orientations of the catalog, all 1,024 sticker combinations and the six project checks. The census was unchanged and 148 tests passed. This was a builder recheck of the three reported cases.
