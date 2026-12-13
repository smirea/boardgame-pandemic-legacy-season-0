# Aiming while the camera moves

December 13, 2026 · `a892e441` · C03, C08, V02, V04 · Prologue, April and December spoilers

**Three edge signs lose letters behind operatives.** All six directions still worked. I sent the Los Angeles, Sydney and Tokyo positions to the lead. These observations concern the integrated camera and map. They leave the broader checklist open.

## Reproduce the positions

Run `bun run build` and `API_PORT=48721 bun run start` on a free local port. I used Renderer and Table & Turns in F8, then One screen and two Chrome profiles sharing a room on the same local server. I used the T3 preview and the [Chrome harness](../../scripts/interaction-harness.ts) after preview upload timeouts. All starts were disposable. No earned recording or external room was involved.

Use [tableFixture](../../apps/ui/src/lib/debug/table.ts) with four people and seed 42. Import the resulting JSON with Backup → Return to table in Table & Turns or Continue → Import a backup on the poster. Use these starts at 1440×932 and 1728×1117.

- For ordinary movement use `prologue-play` with the original hands. For the two edge starts change only `game.players[game.active].location` to `san-francisco` or `los-angeles` before import.
- For `april-play` fill the hands and put `allied-1` and `allied-2` in Prague by setting their team cities. The modified April and edge worlds returned no engine violations.
- Pass the prepared scenarios from `getScenario("december-cia-crowded")` and `getScenario("december-sabik-crowded")` directly to the fixture with the fill flag off.

## Printed routes and overlaps

In Renderer → Opening the three signs on the left read Tokyo, Saigon and Sydney. On the right there are two San Francisco signs, including the angled one east of Saigon, and a Los Angeles sign above Sydney. These are printed directions. Use Drive or ferry and click the destination medallion to follow them.

- **Los Angeles.** Even the single green operative in the modified Prologue start hides the final ON of the Saigon sign below the Tokyo sign. Leave the pointer clear of the stand in crowded December. In the CIA start the two portraits cover more of the sign around (49–65, 325) at 1440. The overlap is also visible in the Sabik layout. Compare April with the same camera.
- **Sydney.** From that Los Angeles Prologue start, drive to Sydney and wait for the boat to land. The operative's head covers the middle of the Los Angeles sign around (1126, 600) at 1440. After review I checked both ends again in Table and One screen at both sizes. The two solo overlaps persisted with the camera at rest.
- **Tokyo.** Drive from the modified San Francisco start to Tokyo. After the approach and return, the green portrait covers the beginning of the San Francisco sign below Tokyo, around (1090, 266) at 1440. The city name remains above the portrait.
- **December vehicles.** The CIA van opened Allied 1 from Los Angeles with Sydney available. The Sydney name opened Drive or ferry, Unrecorded flight, Drive team and Place checkpoint. In the Sabik start the San Francisco van offered Saigon and Tokyo. The adjacent printed San Francisco name offered Drive or ferry, Unrecorded flight and Place checkpoint.
- **Prague.** Both roofs between East Berlin and Prague opened separate Allied 1 and Allied 2 route sheets at both sizes in Table and One screen. Each listed East Berlin, Istanbul, Paris and Warsaw. Clicking Prague's name offered an unrecorded flight paid with Washington, three agents and a fourth-agent warning. In Table, East Berlin's name offered a flight or team move. Escape canceled the choices.

In both Table and One screen at each size the log recorded San Francisco → Tokyo → San Francisco → Saigon → San Francisco and Los Angeles → Sydney → Los Angeles. These were separate starts. Wait for the boat to land to check the portrait. The camera can already be back at rest while the boat is still crossing.

## Aiming at rest

In Renderer → Opening, Tab to the map. For each city in pack order, reset the prefix with Right, type up to five letters without spaces or accents and alternate Enter and Space. Compare the output, accessible name and center of `.aim` with [CITY_POS](../../apps/ui/src/lib/board/mapData.ts) projected through `window.__desk.surface.toScreen`. Then click each projected center and each projected `cityLabel` position, rounded to CSS pixels.

| Renderer | Keyboard | Medallion | Printed name | Largest ring center error |
| --- | ---: | ---: | ---: | ---: |
| 1440×932 | 48/48 | 48/48 | 48/48 | 0.020 px |
| 1728×1117 | 48/48 | 48/48 | 48/48 | 0.018 px |

All keyboard readouts matched the pack's region and affiliation. The screenshots show six region names and distinct affiliation symbols. The [painter](../../apps/ui/src/lib/board/mapTexture.ts) fills a radius-18 disk with the region pattern before drawing a radius-14 medallion. I could not reliably tell the six patterns apart from those narrow rims at table scale. The tiny edge lettering also takes more effort than the city names. The coordinate comparison uses the same projector as the UI. The actual clicks and screenshots check the rendered result separately.

Hover Washington until the stand expands. All four portraits returned distinct seats at both sizes. The exposed wings returned Washington. At 1440 with reduced motion I alternated portrait 1, left wing, portrait 4 and right wing at (249,266), (242,287), (342,266) and (351,287). At 1728 the wing points were (291,344) and (422,344).

## Following another player's drive

Host the Prologue backup online, take Agent 1, join in a second profile and approve Agent 2. Leave the other two seats away. Aim at Leningrad on the waiting host. On the guest, click Toronto, press Enter for Drive or ferry and Enter to spend. Click New York during the approach and repeat before the first crossing finishes. Undo twice and exchange window sizes.

I sampled the Player deck button's bounding width and the ring center on animation frames. Both logs showed Toronto followed by New York. The deck stayed enlarged through the change of direction and returned once. At 1728 on the host its center x moved from 917.09 to 925.44, eased to 924.52 and returned to 917.09. A screenshot during the first crossing showed the car leaving Washington, the guest pointer by New York and the host ring on Leningrad.

| Waiting host | Deck width at rest → peak → rest | Leningrad center at rest → during approach → rest |
| --- | --- | --- |
| 1440×932 | 69.766 → 71.373 → 69.766 | (688.83,169.27) → (691.86,166.53) → (688.83,169.27) |
| 1728×1117 | 83.725 → 85.647 → 83.725 | (826.61,202.50) → (830.23,199.20) → (826.61,202.50) |

- At 1728 I pressed Enter on the waiting host during a fresh Toronto approach. Inspection opened Leningrad with two surveillance. Escape restored the same aim. With reduced motion and Agent 2 in Toronto, I focused the map for each city, typed its prefix, opened inspection with Enter, closed it and clicked the recorded ring center. All 48 inspection titles matched by both methods at each size. This sweep used direct map focus after Tab.
- At each guest size I undid the Toronto drive during the approach. The log reverted, Washington and four actions returned and the deck finished its glance at the original width. In full-view debug Table I also clicked Sydney about 145 ms after confirming Toronto. Coordinate offered Agents 1, 3 and 4. At 183 and 186 ms respectively the Sydney centers were (1132.50,641.77) and (1359.00,769.48). I canceled and undid the drive.
- With reduced motion on the host, the guest's Toronto drive left the deck width fixed at 69.766 or 83.725. In both full-view Table and the shared room, resize up and down with Leningrad focused. On growth the first three frame centers had x=826.61 and y=203.125, 202.50, 202.50. On shrink all three were (688.83,169.27). Diameters were 43.58 and 36.31 respectively. No sampled document exceeded the viewport in either dimension.

All six root checks passed on the tested build. I ran `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (204 passed) and `bun run build`. This covers selected moving targets and crowded arrangements. I did not sample every city during every cue, measure contrast, run a screen reader or test WAN latency.
