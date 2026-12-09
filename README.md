# Pandemic Legacy: Season 0

<video src="docs/media/trailer.mp4" poster="docs/media/trailer-poster.png" controls playsinline width="100%">
  <a href="docs/media/trailer.mp4">
    <img src="docs/media/trailer-poster.png" alt="Pandemic Legacy: Season 0 — Official Launch Trailer (28s · 1080p)" width="100%" />
  </a>
</video>

> **Launch Trailer:** [docs/media/trailer.mp4](docs/media/trailer.mp4) (28s · 1920×1080 · 30 fps · 48 kHz procedural 1962 espionage score) · **Storyboard:** [docs/TRAILER-STORYBOARD.md](docs/TRAILER-STORYBOARD.md) · **Director Workbench:** `/debug/trailer` · **Re-export:** `./scripts/export-trailer.ts` (`bun run trailer:export`)

A digital tabletop implementation of **Pandemic Legacy: Season 0** (2–4 players, Prologue through December, CIA & Sabik branches, 3D 1962 Situation Room desk, live diplomatic passports & disguises, 3D vehicle morphs, PEARL infiltration blueprints, and full Effect Stack rules engine).

## Quick Start

```sh
bun install            # installs dependencies and git hooks
bun run env:generate   # after editing .env or .env.local
bun run dev            # UI and API, with reload
bun run trailer:export # deterministically renders docs/media/trailer.mp4 + poster
```

The UI runs at `http://boardgame-pandemic-legacy-season-0.localhost` and proxies `/api/*` to the API.

## Workspace Layout

- `packages/game/`: Full Pandemic Legacy: Season 0 Effect Stack game engine (2–4 players, Prologue + Months 1–12, CIA & Sabik branches, all cards/boxes/doors/rules/infiltration sites)
- `packages/archive/`: Extracted Season 0 archive verifier
- `packages/shared/`: Types and helpers shared across UI and server
- `apps/playtest/`: Multi-agent playtest daemon, CLI, verbatim reading delivery, and rules coverage auditor
- `apps/ui/`: SvelteKit 5 + Threlte 3D + Tailwind v4 client (`DESIGN.md` semantic tokens, `/debug` component workbench, `/debug/trailer` director)
- `apps/server/`: Bun API serving the built UI and `/api/scans/*` original archive scans
- `docs/game/`: Extracted component archive ([docs/game/README.md](docs/game/README.md)) and canonical rulebook ([docs/game/rules/rulebook.md](docs/game/rules/rulebook.md)) with inline BGG errata ([docs/game/SOURCES.md](docs/game/SOURCES.md))

Configuration lives in the root `.env` (tracked schema and defaults) and `.env.local` (ignored local values), managed by `env-manager`. `AGENTS.md` and each folder's `AGENTS.md` cover conventions, environment setup, and agent worktrees.
