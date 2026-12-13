# Crossing the four blueprints

December 13, 2026 · Full spoilers · H02, H03, V04 · built at `5303fd76`. Read root [AGENTS.md](../../AGENTS.md) fully on entry, handoff and immediately after every compaction. Repeat that instruction in every assignment and handoff.

**One screen reached all 28 rooms through the controls.** The runs below cover 26 distinct security corridors, five hatchways and 14 PEARL areas. These are independent four-seat rehearsals. A destination in one row can be the staged origin in another. No earned campaign or claim of completing H04.

**Keyboard friction on reload.** At 1440×932 with ordinary motion take p-e8 with Rome, Continue, then Enter on the first back at Entrance–2. Reload after #6 lands. With one flip required, focus was on the document body even after another 1.8 seconds. Tab reached Return to map. Focusing the second back and pressing Enter produced #5 and returned to three actions. The first flip and the choice survived. At 1728×1117 with reduced motion, Istanbul + Rome also restored #6 with a choice outstanding and Enter alone did nothing. Treat this as a recovery usability finding. I saw no lost progress or repeat charge.

## How to repeat

Run `bun run build` then `API_PORT=42179 bun run start` on a free loopback port. Start at Debug → Infiltration, then use the poster’s Continue → Import a backup → One screen. Use [fixture](../../apps/ui/src/lib/debug/infiltration.ts) with seed 42 and [game exports](../../packages/game/src/index.ts). For each edge in `pack.sites[site].edges` take `fixture(site, "Approach", edge.b, { edge }).world`, except p-e15 where the destination is edge.a. For site entry use Deal. Call `project(world)`, then export `{ ...save, record: createRecording(save) }` with `save = toSave(world)`. The Loading Dock approach uses September. Other PEARL approaches use December CIA.

I used an incognito preview, then a separate temporary Chrome profile after preview resizing failed. The measurements below use Chrome with the viewport and reduced-motion media feature set through DevTools. I used the file input, pointer hits, focused buttons and keyboard input, including Tab, Enter and Escape. Direct focus on named controls skips the preceding Tab sequence. I read the rendered order, room and token names, log, hand and turn state. No test files or app changes.

In the tables **S** means 1440×932 and **L** means 1728×1117. Motion was reduced unless marked ordinary. Both sizes ran both modes across the session. Each row gives a witnessed route, not four repetitions per route. The document’s scroll width and height matched the viewport at the reported landings, including the paused choices. The debug list scrolls internally.

## Security and entrances

- In debug at L, Computer → Door 2 → Enter on Spend moved the actor to Gatehouse with three actions. At S ordinary, Revisit returned the actor to Entrance with Gatehouse still open, four actions and a fresh seed 43 hand of Sydney and Mexico City. Empty hand refused Door 2 for #6 + #5. Crowded listed all four agents at Entrance and fit both sizes. Reset site at L returned to Tokyo and Cover of Darkness with 2–14 sealed.
- In debug, turn the first Entrance–2 back with Enter and choose Leave the rest face down. Debrief 101 at S left Neutral and a back. Debrief 164 at L ordinary left #6 and a back. Both retained four actions and Door 2. These are public reveals. I found no separate private peek. See [earlier modifier and refusal checks](site-readiness.md#security-routes-and-camera).
- In One screen select Blueprint, or Blueprints → Langley, then Entrance and Spend 1 action. All four Deal starts fell from four actions to three with two cards. At S the Safehouse showed three Box 0006 backs and turned #3. HQ turned #8, #5, #1 and #4. PEARL showed 19 backs and turned #6, #5 and Asia. The inert token faces identified #6 and #5 on p-e1 as Box 0006 and Asia on p-e2 as Box 0003. The interactive passage labels omit box numbers. The decorative backs share a box label in the mixed pool.
- At S with reduced motion and L with ordinary motion, Langley showed eight backs and turned Soviet, South America, Neutral, Allied and Soviet. Infrared Goggles granted two Action tokens. Reload at L kept the five faces, three actions and the grant in the log.

## Every security corridor

Focus the destination, press Enter, pick the listed cards when offered, then confirm Spend 1 action. The seven-card hands stayed at 7/7. **New** counts adjacent security tokens revealed on arrival, excluding separately chosen flips. Some arrivals replace the action count with a required decision. The table stops there unless stated.

| Edge | From → to | Reveal | New | Size |
| --- | --- | --- | ---: | --- |
| ss-1 | Entrance → Front Room | Bangkok | 2 | S ordinary |
| ss-2 | Front Room → Basement | Johannesburg + Lagos | 0 | L |
| hq-1 | Entrance → Office | Rome + Mexico City + Prague | 1 | L |
| hq-2 | Entrance → Security | New York over Delhi by Tab | 2 | S |
| hq-3 | Security → Secret Annex | Manila + Algiers | 1 | L |
| hq-4 | Office → Secret Annex | Bombay | 2 | L |
| lg-1 | Entrance → Briefing Room | Shanghai + Lima | 1 | L |
| lg-2 | Entrance → Armory | Rome + Shanghai | 2 | L |
| lg-3 | Armory → Cold Storage | Leopoldville + Cairo | 1 | L |
| lg-4 | Briefing Room → Cold Storage | Leopoldville over Moscow or Rome | 2 | L |

Bangkok back to Entrance left two actions and no additional flip. Office gave one Action token. Security paused for a scratch. Confirming mark 1 and continuing reached the liability choice with #9 and #3 visible. Langley accepted two cards across three symbols at Briefing Room. Both routes into Cold Storage left three actions.

**Area 1** came from the dossier. From `createSeatedCampaign(4, 42)` begin January, use `advanceThroughMonth` to September lobby, record START_GAME and set the [presentation](../../apps/ui/src/lib/session/presentation.ts) index to 14 before exporting with `saveCampaign`. At S the pocket offered Turn over card 47. Enter showed Entrance and Novosibirsk. Reload restored Put away. Enter filed it and the reading specified Soviet. [Earlier disclosure measurements](site-readiness.md#graph-re-entry-and-discovery) distinguish filing from delivery.

For the remaining areas the destination and order used the door number before the reading. Continue brought the named rooms onto the sheet. The rows give the occupied side, including when one reading named two rooms.

| Edge | From → door and room | Reveal | New | Size |
| --- | --- | --- | ---: | --- |
| p-e1 | Entrance → 2 Gatehouse | Shanghai + Santiago | 1 | S |
| p-e2 | Entrance → 6 Courtyard | Novosibirsk | 3 | S |
| p-e3 | Gatehouse → 3 Loading Dock | Atlanta | 2 | S |
| p-e4 | Loading Dock → 4 Barracks | Novosibirsk | 1 | S |
| p-e5 | Loading Dock → 8 Records Room | Warsaw at L, Shanghai at S | 1 | L, S |
| p-e6 | Barracks → 5 Control Room | Mexico City | 2 | L |
| p-e7 | Control Room → 10 Medical Ward | Novosibirsk + Istanbul | 0 | L |
| p-e8 | Courtyard → 7 Monitoring Room | Istanbul + Rome at L, Rome alone at S | 1 | L, S ordinary |
| p-e9 | Courtyard → 11 Access Panel | Delhi | 0 | L, S |
| p-e10 | Monitoring Room → 8 Records Room | Infiltrate → Istanbul | 1 | S |
| p-e11 | Archives → 12 Clinical Trial Room | Delhi | 2 | S |
| p-e12 | Holding Cells → 10 Director’s Office | Istanbul | 1 | S |
| p-e13 | Holding Cells → 13 Greenhouse | Delhi | 1 | S |
| p-e14 | Director’s Office → 14 Laboratory | Istanbul | 0 | S |
| p-e15 | Clinical Trial Room → 11 Manufacturing Facility | Lagos | 0 | S, L ordinary |
| p-e16 | Clinical Trial Room → 13 Greenhouse | Buenos Aires | 1 | S |

## Five separate payments and crossings

At S set only `world.campaign.availableTunnels = 0` on a fresh copy of each approach. All five locked controls said “No Tunnel stickers left in reserve”. Enter left the actor at the origin, four actions and 7/7. In the stocked starts use the hatch itself. Selecting Novosibirsk alone left nine and no Spend button. Adding Buenos Aires made ten. Confirming discarded both cards, leaving 5/7 and three actions. Each log and tunnel still named the numbered door. Select the tunnel, reveal the indicated City for a separate action and Continue. All five retained 5/7.

| Hatch | From → door and room | Reveal | New | Size and result |
| --- | --- | --- | ---: | --- |
| p-h1 | Gatehouse → 7 Monitoring Room | Shanghai | 3 | S · Reload before crossing kept Door 7 and the sticker. Reload after turning Asia kept the tunnel and pending reveal. |
| p-h2 | Barracks → 9 Holding Cells | Shanghai | 2 | S · Clear, clear, liability. After the third Continue, Allied toward 10 and Neutral toward 13. |
| p-h3 | Monitoring Room → 8 Archives | Delhi | 1 | L · Reload kept mandatory recovery, Neutral toward 12 and the separate #2 corridor to Records. |
| p-h4 | Medical Ward → 14 Laboratory | Shanghai | 1 | L · Reload kept two actions and Europe toward Director’s Office. |
| p-h5 | Greenhouse → 14 Laboratory | Rome | 1 | L ordinary · Reload kept two actions and Europe toward still-sealed 10. |

At S on a separate p-h3, Undo before crossing restored four actions, seven cards, the closed hatch and the same Novosibirsk + Buenos Aires offer. See [007](../design/directives/007-rebuild.md#paying-a-restriction-and-revisiting-known-information) and [earlier shared Undo](tunnel-reasons.md). The [prior walkthrough](site-check.md#movement-doors-and-control) covers two clients. The [readiness pass](site-readiness.md#graph-re-entry-and-discovery) covered 62 directed approaches and repeated entries by command. Those totals are separate from this run.

## Shared doors and reinspection

- **8.** From Monitoring the sealed door offered Infiltrate and Unlock hatchway. Infiltrate led to Records and awarded one Action token. Archives–12 stayed face down. The tunnel run above landed on the other side instead. Reopening Readings after p-e5 at S showed both instructions. Escape and reload retained Records, three actions and one gain in the log.
- **10.** Reload during p-e7 restored the two-room reading. After Continue the closed hatch started at Medical Ward. The Office edges to 9 and 14 were still face down. Readings showed both instructions. Escape and reload retained Medical Ward with three actions. The p-e12 arrival exposed Europe toward 14 instead.
- **11.** At S select Access Panel, then the first Entrance–Courtyard token and the first Courtyard–7 token. Reload kept Europe in place of Asia and Asia beside the unchanged #8. At L ordinary use Lagos three times on p-e15, returning to Clinical Trial Room then entering Manufacturing again. Only the first arrival brought a reading. Reload retained one action, two Action tokens and seven cards. Readings showed both rooms at 1 / 241. Escape left the actor in Manufacturing.

I saw no advance disclosure of the closed destination in the sampled controls, orders or unlock logs. This is a check of those surfaces, not every animation frame, history entry or network payload. The [paired-door rehearsal](paired-door-focus.md) covers the other approach directions and focus. The [eight room decisions](site-readiness.md#eight-room-decisions) cover grants, shortfalls and cover before rewards separately. This pass excludes the lead’s payment timing, queued batches, open-choice focus, 104/123 intermediate states and Control Room loss work. No multiplayer rerun, full Tab audit, audio judgment or performance measurement.

Passed `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (226 passed) and `bun run build`.
