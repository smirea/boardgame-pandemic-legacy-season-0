# Project

- Implementation of the **Pandemic Legacy: Season 0** board game.
- Predecessor: [boardgame-pandemic-legacy-season-2](https://github.com/smirea/boardgame-pandemic-legacy-season-2) (Pandemic Legacy: Season 2).
- Use the Season 2 repo as a high-level reference when tackling new problems or architectural decisions—it is mostly polished and shows how similar patterns were solved. However, treat it as a reference rather than gospel: this is both a newer iteration and a different game with its own rules and context, so don't hesitate to improve or redesign systems where it makes sense.
- **Design language (`DESIGN.md`, `docs/CAMPAIGN-BEATS.md` & `docs/CHARACTERS.md`):** Before building or changing any UI, interaction, or animation, consult `DESIGN.md` (plus `docs/CAMPAIGN-BEATS.md` for campaign reveals, boxes, doors, and story beats, and `docs/CHARACTERS.md` before generating portraits, voices, or flavor text for any recurring character). Keep `DESIGN.md` up to date as the vision evolves, and **push back explicitly** if a request conflicts with stated design guidelines so we either adhere to them or intentionally update `DESIGN.md` and refactor for consistency.
- **Design tokens, rem scaling & zero-`px` rule (interfaces only):** `apps/ui/src/lib/design/theme.ts` (via `defineTokens`) is the single source of truth; run `bun run gen:theme` to regenerate `apps/ui/src/routes/theme.css` (and its Tailwind `@theme inline` bindings). All interface font sizes (`--font-size-*`, `0.75rem` floor — prefer the semantic role aliases in `theme.ts` like `--font-size-label`, `--font-size-telemetry`, `--font-size-control`, `--font-size-button`, `--font-size-body`, `--font-size-card-title`, `--font-size-sheet-title`, `--font-size-overlay-title` for recurring UI roles, keeping raw scale stops for one-off display sizes), spacing (`--space-*`), and component sizes (`--icon-size-*`, `--portrait-width-*`, `--card-width-*`, `--token-size-*`) are whole `1/8-rem` fractions; pass their typed enum names from `apps/ui/src/lib/design/tokens.ts` (`FontSizeName`, `SpaceName`, `IconSizeName`, `PortraitSize`, `CardSize`, `TokenSizeName`) to component props instead of pixel numbers or raw CSS strings, and never use `px` for UI sizing, spacing, or insets (`bun run lint:design` enforces this). `apps/ui/src/routes/layout.css` scales `html` `font-size` with `clamp(16px, min(100vw / 90, 100vh / 56.25), 32px)` so the entire `rem`-based UI scales proportionally on large displays (e.g., Studio Display) while staying at `16px` on `1440×900` and `1280×720`. **Exceptions:** this system governs DOM/CSS interfaces—asset generation scripts (`scripts/gen-*.ts`, `scripts/build-3d-pieces.py`), procedural 2D canvas painters (`lib/board/*.ts`, `lib/cards/*.ts`, `lib/surfaces/materials.ts`, `lib/passports/passportData.ts`, `lib/agents/identity.svelte.ts`), and 3D scene renders (`lib/scene/parts/*`, `DeskScene.svelte`, `PieceTrayScene.svelte`, `lib/scene/art.ts`) are exempt from UI color, spacing, and sizing token constraints (still pull shared game-identity colors like regions, seats, and affiliations from `scene/palette.ts` when matching UI semantics).
- **One source of truth — never recreate prior art (and no `/debug` doppelgängers):** Never recreate a component, canvas painter, 3D part, or effect that already has prior art in `apps/ui/src/lib/` (or a shared package). Always look up the existing implementation first and extend that single source of truth to fit all use cases (live table, overlays, archives, and `/debug`). Every `/debug/*` page must mount the real production module from `apps/ui/src/lib/` as a thin specimen bench—never an inline CSS stand-in or simplified mockup.
- **Mandatory pre-build artifact brief (3 lines before coding):** Before writing code for any UI artifact, component, or `/debug` screen, state three lines up front:
  1. **Prior art reused/extended:** which existing modules in `apps/ui/src/lib/` (e.g., `scene/art.ts`, `scene/parts/*`, `board/paint.ts`, `cards/*`, `motion/*`) or shared packages are reused or updated.
  2. **Printed reference inspected:** which original scans in `docs/game/media/` or `docs/game/records/` were opened to verify material, proportion, and lore.
  3. **Material & motion mechanism:** what renders real texture and weighted movement (canvas grain/ink painters, 3D geometry/relief/lighting, `Sequence`/`Stage` motion, pointer-coupled canvas physics—never CSS `linear-gradient` fake wood/metal/paper or binary CSS-toggle fakes for tactile rituals).

- **Laptop screen only:** The table is designed for one laptop screen. The reference viewport is 1440×900, and the table must hold at 1280×720 with no page scroll. Phones, tablets, and narrow windows are out of scope (`DESIGN.md` §1 and §10): don't build, test, or review layouts for them. This overrides any general instruction to check web UI at phone widths.
- **Design review:** Always pass `bun run lint:design` and inspect UI changes in the running app at both laptop sizes. When creating a new player-facing screen, artifact, ritual, or component—or significantly updating a design or layout—also get a **PASS** from a fresh Gemini 4 Neon review agent under the calibrated `design-critic` skill (`.agents/skills/design-critic/SKILL.md`), anchored to `docs/design/reference/`. Skip the critic for small tweaks, QoL fixes, and `/debug` workbench routes. Green tests, a clean type check, and a quiet console say nothing about design.

# Stack

- Tooling: Bun + TypeScript
- Game engine: Custom Effect Stack engine in `packages/game/` built on `@stefan.inc/boardgame-engine` (`~/code/boardgame-engine`; see `packages/game/AGENTS.md`)
- Shared boardgame & tabletop UI primitives: `@stefan.inc/boardgame-engine` (`~/code/boardgame-engine`) provides the framework-free Effect Stack, Mulberry32 RNG, monotonic log watch, JSON diff/patch/reconcile, dual-mode recordings, replay pacing, headless debug checkpoints, abstract `Deck` / `Bag`, turns/seating/consensus, map drawing/erasing, map/UI pings (with automatic `@stefan.inc/feedback-engine` mapping via `pingable`, `./feedback`, and `./vite`), remote cursors, TS/CSS design-token bridges, asset preloading, IndexedDB replay library, and Svelte 5 / Three.js / Threlte components (`./browser`, `./svelte`, `./feedback`, `./vite`, `./three`, `./threlte`).
- **Shared infrastructure first:** Whenever you build or modify infrastructure (engine/state primitives, replay/recording, networking, tabletop HUD/3D primitives, map tools/pings/cursors, feedback/devtools integration), pause and reflect on whether it belongs in our shared packages (`@stefan.inc/boardgame-engine`, `@stefan.inc/game-networking`, `@stefan.inc/feedback-engine`) so other games benefit too. Err on the side of improving and reusing shared packages rather than duplicating or patching infrastructure locally—while keeping shared APIs clean, cohesive, and free of game-specific rules or feature bloat.
- Server: Bun.serve API (`apps/server/`)
- UI: SvelteKit SPA (`apps/ui/`) with Svelte 5, TanStack Query, and Tailwind CSS v4
- Shared: `@repo/shared` (`packages/shared/`)
- Linting and Hooks: Oxlint + Lefthook
- Networking: `@stefan.inc/game-networking` (`~/code/game-networking`), the package Season 2's `packages/net` and signal Worker became. Nothing here is networked yet. When the table goes online, build it on that package as Season 2 does (`apps/ui/src/lib/session/` and `apps/signal` there): the host's browser owns the campaign, so it is `createHost` and `joinHost` with the host handing each state to `setState`, a `view` per player where `viewFor` gives one, cursors and pings on the lossy lane, and a Worker that mounts `handleSignal`. Never copy networking code in from Season 2, and make any networking fix in the package.

# Structure and commands

- `apps/ui/` owns Svelte routes, styles, and Vite. `apps/server/` owns the Bun API and serves the built UI. `packages/shared/` holds environment-independent types and helpers. Read each folder's `AGENTS.md` before changing it.
- `bun run dev` runs UI and API together; `ui:dev` and `server:dev` run them separately. `bun run start` runs the API serving the built UI. Browser API calls use the same-origin `/api/*` proxy.
- A `monorepo-swift` scaffold also has `app-ios/` with native instructions and its own launcher. See that folder's docs.

# Environment

- Use env-manager's root `.env` schema and named directory targets. Edit values only in the root `.env.local`, then run `bun run env:generate`. Child values and readers are generated projections, not independent configs; commit readers exactly as generated.
- env-manager is a global tool on the developer's machine, never a dependency and never run in CI. A new required setting needs a harmless default in the root `.env`; a secret stays optional in the schema and is required by the server's config in production. If CI fails naming a variable, add its default to the workflow's `env:`, or pass a secret with `${{ secrets.NAME }}` after `env-manager sync github <env> --only NAME`.
- `local:true` keeps generation offline and disables automatic Git updates. Use `env-manager --help` for schema types, target selection, and remote storage.
- Read application settings through generated readers (`apps/ui/env.ts` and `apps/server/src/env.ts`). The server reads them through `apps/server/src/config.ts`, which fails at startup when production lacks a setting. The UI's reader runs only in Vite's Node context; browser code must not import it.
- Keep schema and readers tracked, values files and `.env.override` ignored, and secrets scoped to the server target. Native and browser settings are public.

# Agent worktrees

- T3 Code runs the shared `agent-t3-worktree setup` when it creates a worktree: it installs, gives the worktree its own 10-port block in the git-ignored `.env.override` (main ports plus `10000 + (n - 1) * 1000`), and runs `env-manager gen --local`. Don't run setup by hand. The pre-commit hook and session start run `agent-t3-worktree check --heal`, which reruns setup when something is missing.
- Put repo-specific setup steps, such as codegen, in a `worktree:setup` package script; setup runs it last. Keep everything generic out of the repo.
- Settling the thread, or merging its PR, stops the worktree's servers and simulators and removes the merged worktree with its branch.

- Local web host: boardgame-pandemic-legacy-season-0.localhost -> 14240; browser API calls use the /api proxy.

# Checks and tests

- `bun run lint`, `bun run lint:design`, `bun run typecheck`, and `bun run test` each finish in seconds. The pre-commit hook runs all four in parallel: lint fixes on the staged files, the design lint on the staged UI sources, then the type check and the whole test suite. CI runs them again with `build`, one parallel job each. `.github/CI.md` has the details.
- Read the `tests` skill before adding, changing, or fixing a test. Tests are `*.test.ts` files beside the code they cover and run in-process under `bun test`, with no browser, server, or network. Logic worth testing lives in a plain module that imports no framework, so a test can call it directly.
- `bun run lint:design` fails on any `DESIGN.md` rule in `apps/ui/src` (theme-sync, native `<select>` / `title`, scrollboxes, truncation, raw colors/fonts/font-sizes/spacing/z-index/easing, and `px` sizing/spacing/insets). No baseline or grandfathering is allowed.
- A new check is a package script first. Add it to the hook only if it finishes in seconds, and to CI as its own entry in the `task` matrix.

# README

- `README.md` starts as the scaffold's placeholder. Once the project takes shape, rewrite it for this project and keep it short.

<!-- feedback-engine:start -->
## Feedback

This app uses [Feedback](https://github.com/smirea/feedback-engine/tree/master/packages/web) (`@stefan.inc/feedback-engine`) to collect feedback on its screens. In the running app, Alt+Meta+click anything to open the editor on it. An export someone hands you, `feedback.png`, `feedback.json`, or a ZIP of both, names the component or element of each note and its `file:line`. [The report format](https://github.com/smirea/feedback-engine/blob/master/spec/report.md) describes the JSON.

- When you build or change a Svelte screen, row, card, or chart, follow the `feedback-accessibility` skill: `.agents/skills/feedback-accessibility/SKILL.md`.
- To see a screen as Feedback reads it, open it in a browser and run `await page.evaluate(() => __feedbackEngine.capture())`. It returns the JSON export without opening the editor. Save it as `feedback.json`, and `bun .agents/skills/feedback-accessibility/scripts/taps.js feedback.json` replays every tap on it.
<!-- feedback-engine:end -->
