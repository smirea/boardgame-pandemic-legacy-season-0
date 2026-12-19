# Design directives

A design directive records a player experience the project owner has chosen. Read the applicable entries before changing those parts of the game. These decisions take precedence over older style guidance, prototype layouts and screenshots. The current request can revise them.

| ID | Scope | Reference |
| --- | --- | --- |
| [014 · The unfolded table](014-touch.md) | Desktop-first touch gestures, panels and framing on the unfolded iPhone Duo | [Table & turns](../../../apps/ui/src/routes/debug/table/+page.svelte) |
| [013 · 120 FPS performance](013-performance.md) | 8.33 ms frame budget, GPU instancing, 2D/3D motion decoupling, cached painters, off-thread audio, and `lint:perf` guardrails | [Performance linter](../../../scripts/lint-perf.ts) |
| [012 · Card editions](012-decks.md) | Player and Threat prints, raised city badges, shared travel reward and keypad stickers | [Table checks](../../playtests/deck-editions.md) |
| [011 · Effortless table](011-effortless-table.md) | Information at rest & on hover, direct-on-table play over modals, standardized `Beacon`, pannable zero-idle map, engine undo tribunal, living audio | [Implementation brief](../../../AGENTS.md) |
| [010 · Digital readings](010-digital-readings.md) | Keep story, discoveries and decisions. Automate printed logistics and pass the passport creator in seat order. | [Card and voice audit](../digital-readings-progress.md) |
| [009 · Originals](009-originals.md) | Searchable source images, text and descriptions in debug. Illustrated objects and readable documents in play. | [Originals](../../../apps/ui/src/routes/debug/originals/+page.svelte) |
| [008 · Teach at the table](008-tutorials.md) | Optional setup tours, spoken introductions and inspectable terms on revealed material | [Tutorials](../../../apps/ui/src/routes/debug/tutorials/+page.svelte) |
| [007 · Discover the game together](007-rebuild.md) | Playable campaign, debug-first workflow, physical discovery, illustrated players, shared rituals and continuous motion | [Implementation brief](../../../AGENTS.md) |
| [006 · Character builder and wardrobe](006-fitting-room.md) | Cast, fit, mixable pieces, hair rewards and availability | [Illustration notes](../operative-art.md) |
| [005 · UI reset](005-reset.md) | Retained starting point, shared components and complete debug indexes. Supersedes earlier screen layouts. | [Design rules](../../../AGENTS.md) |
| [001 · Riviera table](001-riviera.md) | Camera, hands, map, tone, physical storytelling and sound | [Production notes](../riviera.md) |
| [002 · Operatives and passports](002-operatives.md) | Character builder, illustration, clothing fit, passport and debug workbench | [Passport concept](../reference/diplomatic-passport.png) |
| [003 · Travel wardrobe](003-travel.md) | Shared pieces, rewards, smaller groups, visa stamps and unlock sequences | [House rules](../../wardrobe.md) |
| [004 · The December table](004-december-table.md) | Four full hands, visible actions, blocked reasons and direct targeting on the map | — |

## Keeping the record

When the owner makes a durable design decision, update the relevant entry or add the next numbered Markdown file and link it above. Include the date, the experience to preserve, a concrete example of success, and any supplied reference in the repository. Identify assumptions separately so they can be revisited. When a decision changes, note what it replaces. Keep current behavior and implementation details in the linked technical notes. A directive is a target and does not certify that it has shipped.
