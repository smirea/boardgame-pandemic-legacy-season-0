# Pandemic Legacy: Season 0

Digital tabletop implementation of **Pandemic Legacy: Season 0** (2–4 players, Prologue through December, CIA & Sabik branches, 3D 1962 Situation Room desk, live diplomatic passports, PEARL infiltration blueprints, and deterministic Effect Stack engine).

[Design directives](docs/design/directives/README.md) records the chosen Riviera direction, visual references and player experience for the table, operatives and travel rewards.

[Passports and the shared wardrobe](docs/wardrobe.md) explains the digital travel house rule, dressing an alias and adding fitted artwork.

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
```

Local host: `http://boardgame-pandemic-legacy-season-0.localhost` (`/api/*` proxied to API).
