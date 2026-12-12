# Pandemic Legacy: Season 0

This repository contains the game engine, campaign archive and a small component library for rebuilding the digital tabletop. The previous season is at `smirea/boardgame-pandemic-legacy-season-2`.

## Current scope

- The UI reset supersedes previous directions for the lobby, playable table, passports, replay, campaign screens and experiments. Keep the poster home, character builder and the seven sections listed in the [reset directive](docs/design/directives/005-reset.md). Preserve source art, generated assets, 3D models, engine, saves, networking, audio, theme variables, feedback and build tooling.
- Read the applicable [design directives](docs/design/directives/README.md) before UI changes. Record new decisions and references there. The owner's latest direction takes precedence. Historical screens and concept images do not authorize adding screens back.

## Design

- Target laptop screens at `1440×900` and `1280×720` with zero document scroll. Phones, tablets and narrow windows are out of scope. Use a scrollable content area for long debug indexes.
- **Every debug index shows the full collection together.** Render groups and items directly from the relevant registry, game pack or archive. No pagination, carousels, sample subsets or mandatory filters. Navigation can jump to a section. Inspection, playback, search and state controls supplement the full index.
- **One canonical implementation per game component.** Extend the components, painters and models under `apps/ui/src/lib/`. Debug routes may supply controls, state, layout and fixtures. They must mount the production components directly, including for thumbnails, card faces, tokens, portraits and animations. Expose reusable production components in `#lib/components.ts` while the gameplay shell is absent. Keep the debug catalog and real routes in sync.
- Preserve the 1962 spy-thriller character of the retained artwork, the warm Riviera palette and distinctive illustrated faces. Use mid-century poster geometry, Swiss grids and tactile objects in proportion to their surroundings. Keep the lit walnut desk, folded map, cyanotypes and manila paper grounded in their real materials. Reserve `PaperSheet` for physical documents such as reports and slips. Keep utilitarian debug controls plain.
- Use the semantic typography roles in `apps/ui/src/lib/design/theme.ts`, from `--font-size-label` through `--font-size-poster`. Keep text at least `0.875rem` (14px) and avoid raw scale tokens. Use tabular numerals for counts. Fit labels without truncation at both viewport sizes.
- Use `InlineSymbol` for symbols, full-color medallions for affiliations and `RegionPatternDefs` or the shared region painter for bands. Pair region hue with its geometric pattern. `InspectSlip` and the top-layer utilities in `#lib/surfaces/portal.ts` (`popover="manual"`) are for extra information such as rules or refusal reasons. Avoid redundant tooltips on readable cards.
- Keep in-world text concise. Omit redundant captions, decorative agency codes, branding outside titles and boxes, duplicate counters, color names beside color indicators, dashed outlines on occupied slots, static legends and mechanical setup prose. Keep full rules available for inspection in debug.
- Use one motion path per visual transition. Bind tabletop transitions to the full set of `AnimationCue` events from `@repo/game` using `Sequence` and `Stage` in `#lib/motion/`. Keep the order and position of physical components clear during draws and reveals. Let players handle major unlocks and irreversible acts directly. Allow board inspection during full-screen sequences without adding a permanent HUD toggle. Respect reduced motion. Preserve the distinction between quiet arrival stamps and major reward sequences.
- Use semantic controls, keyboard access and accessible names. Attach feedback from `@stefan.inc/boardgame-engine/feedback` to distinctive surfaces. Preserve cast, artwork and audio contracts. Keep recurring characters from `#lib/characters/cast.ts` recognizable by silhouette and voice. Use background-free dialogue portraits and a brisk pace.

## Engineering

- Fail explicitly on missing story dispositions, art, cast poses, animation cues or debug component coverage. Avoid silent fallbacks.
- Derive legal actions and refusal reasons from `@repo/game` through `reject()` and `options`. Keep the game rules out of the UI.
- Put game-agnostic engine, tabletop UI, networking and feedback primitives into `@stefan.inc/boardgame-engine`, `@stefan.inc/game-networking` or `@stefan.inc/feedback-engine`.
- Run `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` and `bun run build`. Exercise the changed interactions in the built app at both laptop sizes. The former live gameplay motion gate retired with its route.
- Run `bun run gen:theme` after editing `apps/ui/src/lib/design/theme.ts` and `bun run gen:content` after editing `docs/game/`.
- `boardgame-pandemic-legacy-season-0.localhost` points to port 14240 with `/api/*` proxied to the API.
