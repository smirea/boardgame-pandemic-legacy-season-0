# Infiltration starts · December 12, 2026

Full spoilers. H01–04, E05, E12 and V03. Rechecked the three findings in `git show e80abbc:docs/playtests/site-check.md` against [the fixture](../../apps/ui/src/lib/debug/infiltration.ts) at `b070db9`. Four seats, seed 42. These are isolated setups. Crowded and Observe place several people inside for inspection even though mop-up normally returns an operative to the city.

## Built interactions

Ran `bun run build` and `API_PORT=39728 bun run start` on a private loopback origin. Used Debug → Infiltration and Table & Turns at 1440×932 and 1728×1117. The document stayed at viewport height at both sizes.

In PEARL choose each Scenario, inspect Door 2 and confirm the offered crossing where possible. The three examples share Neutral and #5. Only the symbols move between existing slots. At this deal, the #6 from p-e1 moves to p-e9.

| Scenario | Observed at both sizes |
| --- | --- |
| Rule R | Santiago #5 alone opened Gatehouse. Three actions left, Santiago retained. |
| Computer | Osaka #4 alone opened Gatehouse with the Portable Computing Device. Three actions left, Osaka retained. Used Enter to confirm at 1440. |
| No computer | Osaka #4 matched Neutral. Door 2 reported a missing #5 and stayed closed with four actions left. |
| Reset site | Entrance, four actions, Tokyo and Cover of Darkness, original #6 and #5. Reset also held after interrupting a slow crossing at 1440. |
| Two routes | Door 10 offered Corridor with Europe or Tunnel. Cancelled with Escape. |
| Debriefs 101 and 164 | Offered up to two and four flips respectively, both with the option to stop. |

Crowded showed four named occupants in Entrance on every sheet. Reset site returned to one. PEARL Observe showed seat 2 watching seat 1 from Gatehouse with no move available. Wrong alias disabled Entrance for the Allied operative in Novosibirsk.

Only PEARL has the Scenario menu. For all four sites, serialized each Crowded, Observe and Wrong alias world with `toSave` and a fresh `createRecording`. Used Backup → Resume in Table & Turns at both sizes. Inspected the city strips and occupants, then opened Blueprint (Blueprints → Langley in November) for each refused entrance. The table follows the actor on import. The observer projection was checked separately.

| Site | City and required alias for every occupant | Second room in Observe | Wrong alias refused outside |
| --- | --- | --- | --- |
| Safehouse | Mexico City · Neutral | Front Room | Allied |
| HQ | Leningrad · Soviet | Office | Allied |
| Langley | Washington · Allied | Briefing Room | Neutral |
| PEARL | Novosibirsk · Soviet | Gatehouse | Allied |

**For the [motion owner](../design/motion.md)**, choose Slow motion → Computer → Door 2 → Spend 1 action. At both sizes the next route to Door 3 lit up while its token still showed a back, Door 2 was still sealed and the portrait was at Entrance. The footer already named Gatehouse. The fixture keeps the existing slot IDs, reveals and movement cues. No presentation changes here.

## Engine checks

Recreated 159 starts twice, compared worlds, and checked a fresh Entry after each. Round-tripped the starts through JSON, `parseSave` and `violations`. Verified Player pile totals and every occupant’s site, room, city and active issued alias. The set covered seven common starts per site including a seed-43 Revisit from Open, eight PEARL examples, Observe and Wrong alias at the other three sites, 28 visits, 62 directed approaches, nine missions, 12 exhausted rooms, three burns and three shortfalls.

Dispatched entry from Deal at every site and compared each Wrong alias refusal with `reject` and the projected reason. Checked each Gatehouse example against Entry for matching card and symbol inventories, unchanged slot IDs and reveal flags, and availability of the device only when unassigned. Both approved commands opened Door 2 once and their resulting saves parsed. This checks staged starts and targeted actions only. It does not establish campaign reachability or replay every route.

Passed `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (181 passed) and `bun run build` (chunk size warning).
