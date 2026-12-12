# Crowded December rehearsal · 2026-12-12

Campaign spoilers. Controlled fixtures on `aa3283b` from `d18a1d0` for A07, B01–04, C02, C04, C06, C10 and part of V04. The two existing December milestones and endgame scenarios remain available. No production surfaces or interactions changed.

## Repeat the turn

Run `bun run build` and `bun run start`. In `/debug/table`, choose four people, seed 42 and either scenario below. Leave **Fill milestone hands** off. Use F8 for the full table, then F8 again and **Staged** to switch viewers or restage. These selectors also work with `./scripts/play-game.ts --scenario <id> --seed 42` and four `--player` arguments.

| Selector | Rehearsal |
| --- | --- |
| `december-cia-crowded` | Allied 1 is with Alexandra in Los Angeles. Preview taking it to San Francisco as a passenger. Cancel, then use Drive team to remove the final Pursuit token. |
| `december-sabik-crowded` | Allied 1 is already in San Francisco. Assemble Allied 2, drive it there and choose **Bring Cooper to Sabik** under Acquire targets. |

Both use the simulated campaign and real December setup, then stage turn 17. This replaces the board, locations and deal without playing the preceding sixteen turns. The Threat deck retains its setup strata. The turn marker is the only retained history. These starts show a decision, not evidence of campaign reachability or network consent.

Two pairs share cities. The first pair meets in Toronto instead if Los Angeles has a Control Center. The other two hold Soviet identities in Novosibirsk with enough City cards for the laboratory. All four operatives have three issued booklets and seven cards each, including any symptoms from entering the cities. The lead holds the local card and five other Allied cards. The first team accounts for five Allied discards. Thirty-two draws consume the front of the seeded player piles. Only ordinary cards change places when filling hands and retaining another candidate for LION’S TOOTH.

## Engine and CLI evidence

- Built each registry entry for every advertised seat count and seeds 0–79. The 23 existing entries gave 4,960 starts and 290,650 commands. The two additions gave 160 starts and 31,226 commands. Every build passed the registry checks and every offered command from every seat passed `reject` at zero undo depth.
- In the new starts, checked complete card accounting, each hand limit, all twelve occupations and signatures, fixed portraits, asset ownership, wardrobe validation, three active objectives and public eliminations with at least two possible cities. Each start offered 12–14 legal and 7–9 blocked orders. On seeds 11 and 76 the simulated goggles occupied a required slot, so the same item goes to the Soviet operative at PEARL.
- Dispatched the branch-specific sequence for every seed. Capture Sabik or Bring Cooper to Sabik completed with zero invariant violations. Both scenarios rebuilt identically and survived save serialization and parsing at 42 and the CLI default 1962.
- `./scripts/play-game.ts --list-scenarios` exposed both IDs. The executable refused each with three players. With four named players, exercised the CLI’s `GameHost.executeExpression` directly to avoid launching autonomous players. CIA accepted `drive-team:allied-1:san-francisco`. Sabik accepted `assemble-team:allied`, `drive-team:allied-2:san-francisco`, then `acquire:dec-s3`. Both returned the expected completion and no violations.
- Passed `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (146 passed) and `bun run build`.

## Built table observations

Used an isolated browser on the worktree server at port 24241. At both 1440×932 and 1728×1117 the document matched the viewport with no outer scroll. Pointer input opened orders and portraits. Tab, Enter and Escape selected targets, expanded stacks, opened inspections and backed out.

- **Opening.** Followed Agent 2 with two cards in Washington. Canceled a route, drove to Toronto at 1440 and New York at 1728, saw three actions and the destination in the log, then undid each to Washington and four actions. Switched to Agent 3 at both sizes and saw Agent 2’s orders alongside Agent 3’s own hand.
- **CIA.** Saw two possible cities, 13 available orders and eight refusals. Spy Camera explained that Los Angeles was absent from the discard. The Visa offered Novosibirsk and optional team carriage. At 1728 the San Francisco passenger preview specified one action and completion of the pursuit. Escape backed out through routes and returned focus to Drive or ferry. At both sizes drove alone to Atlanta and undid to Los Angeles. From Maximilian’s view Alexandra stayed on duty. Opened Mild Paralysis from her expanded stack and Escape returned to that card. At 1440 confirmed the team move and reached Debrief 181.
- **Sabik.** Saw four possible cities, 14 available orders and seven refusals. At 1440 offering Los Angeles to Christopher showed 8/7 before payment. Canceled, drove to Atlanta and undid at both sizes. With Christopher viewing, expanded Maximilian’s hand and inspected Counter-Intelligence by keyboard. At 1728 canceled a two-card selection with four actions and seven cards intact. Then paid Atlanta, Istanbul, London, New York and Rome, keeping Los Angeles and Mild Paralysis. The hand fell to 2/7. Moving Allied 2 changed Cooper from 1/2 to 2/2. Acquire targets offered two objectives. LION’S TOOTH warned that only one of four cities was covered and a miss would fail. Backed out, chose Cooper and reached Debrief 184.

## For the lead

All 21 orders, the viewer’s seven cards, three objectives and the latest log entry fit together at rest. The 1440 order buttons measured 14px. Long names wrapped in the duty header and lower portrait. The dense log often showed only the latest move. The expanded right-hand fan covered the Novosibirsk pair on the map while inspecting it, though the objective slips stayed clear. In the solo observer view available orders still showed arrows but could not be used to move the active operative.

Undo restored the city, hand and action count but left focus on the document body at both sizes. After the second team moved, the focused Drive team hint described Allied 1 going back to Los Angeles while the log showed the just-completed trip to San Francisco. These are production follow-ups. Remote handover, assistive technology, reduced motion, feedback delivery and performance were outside this rehearsal.
