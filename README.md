# Pandemic Legacy: Season 0

The playable interface is being rebuilt. The rules engine, campaign archive, saves, networking, audio, art and 3D models remain available. Start with the [implementation brief](AGENTS.md). The [shared checklist](IMPLEMENTATION.md) tracks the plan, decisions and verification and contains full campaign spoilers.

Open `/` for the poster home, `/character-builder` to build a sample operative or `/debug` for the component indexes. The builder and debug controls use local previews and do not change campaign saves. Run the UI and API together to load the archived card scans.

| Section | Contents |
| --- | --- |
| [Cards](apps/ui/src/routes/debug/cards/+page.svelte) | Card families, printable sides and campaign markings |
| [Decks](apps/ui/src/routes/debug/decks/+page.svelte) | Physical deck orders and playable draw sequences from engine scenarios |
| [Pieces & Vehicles](apps/ui/src/routes/debug/pieces/+page.svelte) | 3D pieces, vehicles and both boxes of security tokens |
| [Wardrobe](apps/ui/src/routes/debug/wardrobe/+page.svelte) | Character builder with the whole collection available to try on |
| [Travel Rewards](apps/ui/src/routes/debug/travel-rewards/+page.svelte) | Arrival stamps, regional unlocks and full completion sequences |
| [Symbology](apps/ui/src/routes/debug/symbology/+page.svelte) | Rules symbols and traced icons |
| [Renderer](apps/ui/src/routes/debug/renderer/+page.svelte) | Interactive 3D table, pawn movement and city draws |

[AGENTS.md](AGENTS.md) contains the design and engineering rules. See the [design directives](docs/design/directives/README.md) for decisions and references, the [component library](apps/ui/src/lib/components.ts) for shared UI, and [the wardrobe guide](docs/wardrobe.md) for the travel house rule.

## Commands

```sh
bun install            # install deps + lefthook pre-commit hooks
bun run env:generate   # regenerate env readers after editing .env / .env.local
bun run dev            # UI (14240) + API (14241)
bun run lint:ci        # oxlint
bun run lint:design    # UI design-token & tabletop layout rules
bun run lint:arch      # package determinism & boundary rules
bun run typecheck      # Svelte + TypeScript checks across all workspaces
bun run test           # in-process millisecond logic & archive checks
bun run build          # production UI + server build
bun run start          # Bun server and the built UI
```

Open `http://boardgame-pandemic-legacy-season-0.localhost` in development. Vite forwards `/api/*` and the `/signal` WebSocket to the Bun server.

The production client also connects to `/signal` on the same origin. Forward WebSocket upgrades to the same Bun process for everyone in a room. The process keeps room listings in memory and introduces peers. The host browser runs the game and saves it locally. The built-in relay supplies no TURN servers, so peers need a direct WebRTC connection.
