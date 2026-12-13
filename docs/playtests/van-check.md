# Prague to Shanghai · December 12, 2026

Campaign spoilers for C03, C06, C07, E03 and M08. Built from `a7ed3e0` with `bun run build` and served via `bun run start` on the worktree port. Used a private Chrome profile and synthetic backups only.

## Repeat the position

1. Start with the three-seat Cargo Pilot exercise at seed 42. Put the pilot and a second operative in Prague with Soviet 1 and 2. Return the other vans to supply. Add permanent safehouses to Prague and Shanghai, two agents each to Prague, East Berlin, Warsaw, Istanbul and Rome, and Satellites in Europe and Asia. Balance the supplies. In Table & Turns, import the backup and return to the table.
2. For August, use the three-seat Soviet liabilities scenario at 42, set attempt two, and advance setup to actions with the first seat using the Neutral identity. Give that seat Cargo Pilot with Transport Crew. Use the same positions, set Kiev to two agents, and put additional safehouses in Kiev, London, Mexico City and Tokyo. The engine reported no violations. For the Kiev comparison move the second operative to Warsaw, then the pilot to Washington and return both vans.
3. After the debug rehearsal, import the August copy through Continue → Import a backup → One screen. Open Cargo flight, aim at Shanghai, select both teams and spend one action. Undo.

On the original build one van was beside Istanbul and the other crowded the Prague label. Choosing Shanghai moved the paper over the medallion, its name and the safehouse. The corrected layout reserves the first two vans together and checks both positions against nearby cities. Board vans are 10% smaller and sit straighter. The confirmation now follows the chosen destination through passenger and payment choices.

## Observations

- At 1440×932 and 1728×1117 both vans parked on the Prague side of the gap to East Berlin. Clicking each opened its own Drive team routes from Prague. The two portraits, agent count and printed names remained visible. Hovering the agents east of Kiev reported Kiev, two agents and three surveillance. Checked the Prague, Istanbul and Kiev names separately at the larger size.
- Selected Shanghai on the map by pointer and by tabbing past Cancel, typing `sha` and pressing Enter. The list, aim and confirmation all showed three surveillance. The confirmation ended at x=272 and x=326 respectively on One screen. Both checks stayed visible with the one-action price. The log recorded two teams arriving and three remaining actions. Moving only Soviet 2 left Soviet 1 in Prague. Drive team then distinguished the two origins and kept the eastern destinations clear.
- Local feedback captures identified both team IDs at departure, arrival and after Undo. The existing board transfer carried the same two vans between their parking places. Intermediate frames at both sizes showed two staggered vans and the pilot's plane in flight, with no duplicate parked vans. Undo during flight and after landing restored Prague and four actions. Reopening the saved position showed both vans at rest. Repeated the flight and Undo with reduced motion at both sizes.
- In both crowded December starts the table fit without document scroll, as did the August runs. Checked the San Francisco Pursuit disk and European and African Satellites. Selecting Allied 1 as a passenger showed the last-lead consequence, two surveillance and one action. Cancel preserved the turn. Drove to Atlanta and undid to Los Angeles.
- A separate geometry check placed one, two and three vans in turn at all 48 cities with two pawns, two agents and a permanent safehouse. All 288 van centers were closer to their own medallion than any other. This measures centers only. An artificial nine-van pile can still crowd the boundary. The rehearsal did not cover every possible pile, a remote peer, feedback submission or a screen reader.

Passed `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (185 passed) and `bun run build`.
