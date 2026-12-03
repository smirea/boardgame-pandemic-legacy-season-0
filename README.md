# boardgame-pandemic-legacy-season-0

The extracted Pandemic Legacy: Season 0 game lives in [docs/game](docs/game/README.md): every workshop component, the rulebook, the images, and the meshes, one record per piece. That README is the map.

[docs/game/rules/rulebook.md](docs/game/rules/rulebook.md) is the canonical field manual with every rule sticker in its slot and attributed inline BGG official errata, designer rulings, and community clarifications (component-specific errata live on each record in `docs/game/records/`, with BGG scraping provenance in [docs/game/SOURCES.md](docs/game/SOURCES.md)). An HTML comment before each sticker says which card unlocks it.

Created on 2026-11-25 with [setup-new-app](https://github.com/smirea/stefan-utils/tree/master/scripts/setup-new-app) (`--type client-server`). `.github/CI.md` describes the CI checks.

SvelteKit UI, Bun API, and shared TypeScript contracts in a Bun workspace.

- `packages/game/`: Full Pandemic Legacy: Season 0 Effect Stack game engine (2–4 players, Prologue + Months 1–12, CIA & Sabik branches, all cards/boxes/doors/rules/infiltration sites)
- `packages/archive/`: Extracted Season 0 archive verifier
- `packages/shared/`: types and helpers shared across UI and server
- `apps/playtest/`: Multi-agent playtest daemon, CLI, verbatim reading delivery, and rules coverage auditor
- `apps/ui/`: Playable 1962 Cold War SvelteKit 5 tabletop client (folded paper world map, 4 infiltration blueprints, physical rituals, 33 Grok art plates, 191 Gemini 3.8 voice clips, 5-stem reactive Web Audio score, and `/debug`, `/debug/audio`, `/debug/story` workbenches)
- `apps/server/`: Bun API serving the built UI and `/api/scans/*` original archive scans

```sh
bun install            # also installs the git hooks
bun run env:generate   # after editing .env or .env.local
bun run dev            # UI and API, with reload
```

The UI runs at http://boardgame-pandemic-legacy-season-0.localhost and proxies `/api/*` to the API.

Configuration lives in the root `.env` (tracked schema and defaults) and `.env.local` (ignored local values), managed by `env-manager`. Secrets belong to `apps/server`; browser settings are public.

`AGENTS.md` and each folder's `AGENTS.md` cover conventions, the environment setup, and agent worktrees.
