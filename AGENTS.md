# Pandemic Legacy: Season 0

Digital tabletop implementation of **Pandemic Legacy: Season 0** (predecessor reference: `smirea/boardgame-pandemic-legacy-season-2`).

- **Design:** Read the relevant [design directives](docs/design/directives/README.md) and [DESIGN.md](DESIGN.md) before UI changes. Record new owner decisions and supplied references in the directives. Current directives take precedence over earlier art direction.
- **Zero fallbacks:** Define explicit expectations (story dispositions, card art, animation cues, debug subsystem parity, interaction probes) and fail loudly when unmet.
- **Laptop screen only:** Reference viewport is `1440×900`, must hold at `1280×720` with zero page scroll. Phones, tablets, and narrow windows are out of scope (overrides any general rule to check mobile widths).
- **One source of truth:** Search and extend existing modules in `apps/ui/src/lib/` before writing new UI or canvas/3D code; every `kind: "subsystem"` `/debug/*` route mounts live production modules directly (`lint:arch` enforces parity).
- **Single legality oracle:** Derive legal actions and refusal reasons from `@repo/game` (`reject()`, `options`); never duplicate game rules in UI.
- **Shared packages first:** Put game-agnostic engine, tabletop UI, networking, or feedback primitives in `@stefan.inc/boardgame-engine`, `@stefan.inc/game-networking`, or `@stefan.inc/feedback-engine` rather than duplicating locally.
- **Checks & codegen:** `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test`, `bun run build`, and `bun run probe:motion` (live-gameplay motion & interaction gate on `/debug/game` against the running app). Run `bun run gen:theme` after editing `apps/ui/src/lib/design/theme.ts`, and `bun run gen:content` after editing `docs/game/`.
- **Local host:** `boardgame-pandemic-legacy-season-0.localhost -> 14240` (`/api/*` proxied to API).
