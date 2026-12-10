---
section: bg-pandemic-0
gc: agent-t3-worktree gc --repo .
teardown: agent-t3-worktree teardown
ship: pr-ship --merge
---

Repo config for the global `task-orchestrator` skill (`~/code/ai-files/skills/task-orchestrator/`). Its `scripts/check-config.ts` validates this file.

# Orchestrator

- `AGENTS.md` holds the architecture and product rules, and `apps/ui/AGENTS.md`, `apps/server/AGENTS.md`, `packages/game/AGENTS.md`, and `packages/shared/AGENTS.md` cover each workspace. The decision and lore docs are `DESIGN.md`, `docs/CAMPAIGN-BEATS.md`, `docs/CHARACTERS.md`, `docs/game/` (printed rulebook, records, board layout, catalog, media scans), and `docs/design/reference/`.
- Most tasks arrive from the game's Feedback editor (Alt+Cmd+click, then Share › ProcrastiMate) with an annotated image and `feedback.json`. The JSON names each tagged component's `file:line`, and its `Route` metadata gives the path (including `/debug/<slug>` workbench routes). `procrastimate images` downloads both.
- Natural areas:
  - the rules and content: `packages/game` (Effect Stack engine on `@stefan.inc/boardgame-engine`, `reject`, `content/archive.generated.ts`, recordings) and `packages/archive` / `packages/shared`. A rule or printed-content change may also touch `docs/game/` and `scripts/gen-content.ts`.
  - the 3D desk, board, and motion engine: `apps/ui/src/lib/scene` (Threlte scene, `art.ts`, `palette.ts`, `sequences.ts`, `parts/*`, `models/*`), `apps/ui/src/lib/board` (map compositing, `board-layout.json`, `paint.ts`), `apps/ui/src/lib/motion` (`Sequence`/`Stage`), and `apps/ui/src/lib/pieces`.
  - cards and printed artifacts: `apps/ui/src/lib/cards`, `apps/ui/src/lib/passports`, `apps/ui/src/lib/folders`, `apps/ui/src/lib/packages`, `apps/ui/src/lib/legacy`, `apps/ui/src/lib/rituals`, `apps/ui/src/lib/story`, `apps/ui/src/lib/characters`, `apps/ui/src/lib/symbols`, `apps/ui/src/lib/surfaces` (Top Layer portal, `InspectSlip`, `ScanPeek`).
  - HUD, infiltration, crisis, campaign flow, audio, presence, and trailer: `apps/ui/src/lib/hud`, `infiltration`, `crisis`, `campaign`, `audio`, `presence`, `trailer`.
  - `/debug` workbench: `apps/ui/src/lib/debug/catalog.ts`, `apps/ui/src/lib/workbench`, and `apps/ui/src/routes/debug/*`. Remember `/debug/*` pages are thin specimen benches mounting production modules from `apps/ui/src/lib/`—a fix reported from `/debug/<slug>` almost always belongs in the production module under `apps/ui/src/lib/` rather than a `/debug` workaround.
  - server API: `apps/server`.
  - playtest lab: `apps/playtest` and `scripts/play-game.ts`.
- Clients a job can cover: the browser on a laptop only (1440×900 reference, holding at 1280×720 with no page scroll). Phones, tablets, and narrow windows are out of scope.
- Usual shared work: design tokens (`apps/ui/src/routes/theme.css`, `apps/ui/src/lib/design/tokens.ts`, `apps/ui/src/lib/scene/palette.ts`), regenerated archive content (`bun run gen:content`), shared `@stefan.inc/boardgame-engine` / `@stefan.inc/game-networking` / `@stefan.inc/feedback-engine` changes (which go to their own repo as a dependency job), and engine state/command changes that both the UI and `apps/playtest` consume.
- Human-only tasks: physical-feel or artistic judgements that `DESIGN.md` and `docs/design/reference/` don't settle, and regenerating expensive media/voice assets when the direction is open.
- Known shared failures: none yet.

# Worker

## Setup

- Read `AGENTS.md`, `DESIGN.md`, and the workspace `AGENTS.md` for each folder you touch (`apps/ui/AGENTS.md`, `packages/game/AGENTS.md`, etc.) before editing.
- Follow the one-source-of-truth rule (never recreate prior art or build `/debug` doppelgängers) and state the 3-line pre-build artifact brief before UI code.
- Your worktree builds from the `.env` defaults on its own ports (`.env.override` from `agent-t3-worktree setup`).

## Verification

- Engine and logic: `bun run test` (in-process `bun test`, no browser/server/network). If you change printed game content under `docs/game/`, run `bun run gen:content`.
- UI: always pass `bun run lint:design` and inspect UI changes in the running app (`bun run dev` on your worktree's ports) at both laptop sizes (1440×900 and 1280×720, no page scroll; never check phone or narrow widths). Stop the dev server before finishing.
- When creating a new player-facing screen, artifact, ritual, or component—or significantly updating a design or layout—also get a PASS from a fresh Gemini 4 Neon review agent under `.agents/skills/design-critic/SKILL.md` anchored to `docs/design/reference/` (and run interactive `capture.ts` audits first for any Top Layer overlay). Skip the critic for small tweaks, QoL fixes, and `/debug` workbench routes.
- Before the PR: `bun run lint:ci`, `bun run lint:design`, `bun run typecheck`, `bun run test`, and `bun run build`, matching `.github/workflows/ci.yml`.

## After the merge

- There is no deploy job in CI yet; wait for CI on master to go green after the merge and fix it if it fails.
