# Pandemic Legacy: Season 0 — Implementation Tracker

## Goal

Build the playable 1962 Cold War tabletop client for Pandemic Legacy: Season 0 on top of `@repo/game` and `@stefan.inc/boardgame-engine`, paired with a cohesive Grok-generated art library, Gemini-voiced campaign narrative across Prologue through December (CIA and Sabik branches), and a reactive cinematic 1962 adaptive film score. Verify each major milestone in a real browser with dedicated Sonnet Medium playtest subagents.

## Definition of done (falsifiable predicate)

1. `bun run test`, `bun run typecheck`, `bun run lint:ci`, and `bun run build` exit 0.
2. Live browser playtests (run by `claudeAgent/claude-sonnet-5-5`, `effort=medium` against `bun run dev` via `preview_*`) complete Prologue setup through turn end and verify milestone scenarios (January passport forging + field report rip, March Box 0001 MEDUSA arrival, April Box 0007 second passport, May Dr. Morris transition + budget tear, June infiltration blueprint, September Box 0003 false bottom + PEARL compound, November Sabik schism, December finale) at laptop width (1440x900) with zero console errors, zero full-page scroll, zero broken images, and working tactile interactions.
3. All generated visual assets pass style-anchor visual inspection and resolve in `apps/ui/src/lib/assets/manifest.generated.ts`.
4. All campaign story beats map cleanly to `docs/CAMPAIGN-BEATS.md` and `docs/CHARACTERS.md`, with synthesized Gemini voices verified on disk.
5. The adaptive 1962 soundtrack responds smoothly to Threat Level, MEDUSA era, infiltration stealth, character themes, crisis stingers, and December finale, verified both via offline audio audit and interactive `/debug/audio` controls.
6. `bun run lint:design` exits 0, and every screen has a `design-critic` PASS (`.agents/skills/design-critic/SKILL.md`) at 1440×900 and 1280×720. Items 1 and 2 say nothing about design: the first build met them and failed this one.

---

## First-principles process audits (optimize before bulk work)

1. **Board architecture (Keep 2D print craft / Drop WebGL 3D):** Season 0 is a folded 1962 modernist paper map with Saul Bass geometric region patterns and cyan architectural blueprints. A vector SVG + paper-crease tabletop with CSS shadows, smooth pan/zoom, `SketchOverlay2D`, `UiPings`, and `flyTo` avoids WebGL overhead, keeps typography and patterns crisp at all DPIs, and transitions cleanly into compound blueprints.
2. **Digital asset audit (Keep / Drop / Translate before calling Grok):**
   - **Keep (Grok `image_gen` with one approved style-anchor reference):**
     - `art/style-anchor.webp` (approved first before any parallel batch)
     - 4 core story cast portraits (`cooper`, `morris`, `sabik-shadow`, `sabik-unmasked`) governed by `docs/CHARACTERS.md`
     - 8 player field agent base portraits (`agent-01`..`agent-08`) visually distinct from the cast
     - 8 period disguise stickers/overlays (`disguise-*`)
     - 4 tabletop ritual props (`game-box-lid`, `safe-deposit-box`, `nz-briefcase`, `pearl-dossier`)
     - 8 showstopper narrative scene plates (`langley-1962`, `siberian-bunker`, `medusa-outbreak`, `langley-raid`, `sabik-hq-memo`, `pearl-compound`, `november-offer`, `december-standoff`)
   - **Drop / Native render:** All printed cards (City, Event, Legacy, Operations, Objective, Debrief, Psych Test, Symptom, Restriction, Passports, Blueprints) render natively in Svelte/CSS using `theme.css` tokens + `ScanPeek` served from `/api/scans/*`.
   - **Prompt guard learned in prototype:** Grok adds vintage poster title copy unless prompts explicitly forbid text (`NO TEXT, NO LETTERS, NO NUMBERS, NO CAPTIONS, NO FRAMES, NO WATERMARKS`). Encode that guard directly inside `apps/ui/scripts/gen-assets.ts`.
3. **Narrative & Gemini voice pipeline:** Write the full cast and campaign beat script first, audition 1 sample line per character with `gen-voices.ts --samples` to confirm brisk anti-drawl delivery and distinct registers, then synthesize the full voice bank with content-hash caching.
4. **Cinematic soundtrack architecture:** Replace Season 2's sparse monophonic ambient drone with a 5-stem bar-quantized Web Audio film score (analog desk/string bed, walking bass -> 5/4 espionage ostinato, John Barry minor-9th / MEDUSA cluster harmony, character & act leitmotifs, dramatic stingers + analog 1962 foley) plus an offline spectral/energy audit script and live `/debug/audio` director panel.
5. **Parallel worktree seams (zero write collisions):**
   - Main thread: `packages/game/**`, `apps/server/**`, `apps/ui/src/lib/{session,board,cards,hud,rituals,infiltration,debug}/**`, `apps/ui/src/routes/**`
   - Asset Studio (`grok/grok-4.7`): `apps/ui/scripts/gen-assets.ts`, `apps/ui/src/lib/assets/**`, `apps/ui/static/{art,cast,agents,disguises,props,scenes}/**`
   - Story & Voice Studio (`antigravity/gemini-4-neon`): `apps/ui/scripts/gen-voices.ts`, `apps/ui/src/lib/story/**`, `apps/ui/static/voices/**`
   - Soundtrack & Foley Studio (`claudeAgent/claude-opus-5-5`): `apps/ui/scripts/audit-audio.ts`, `apps/ui/src/lib/audio/**`

---

## Milestone status

| Milestone | Scope | Owner | Status | Verification |
|---|---|---|---|---|
| **M0 — Foundation & Contracts** | `PROJECT.md`, `@repo/game` `PlayerView` + enriched `AnimationCue` + milestone scenarios, `/api/scans/*`, `gen-scans.ts`, UI deps, `contracts.ts` | Main thread | Done | 45 tests + typecheck + lint green |
| **M1 — Playable Core Tabletop** | Session store, 1962 folded paper world map (48 cities + patterns + routes + pieces + pan/zoom + drawings), canonical cards + `ScanPeek`, single-screen HUD, lobby/setup/turn/decision/upkeep flows, `/debug` scenario workbench | Main thread | Done (QA fixes landed) | Sonnet Medium QA found 0 P0, 5 P1, 9 P2; all P1 layout/404/label issues and P2 polish fixed |
| **M1W — Specialist Wave 1A: Digital Assets** | Style anchor + parallel Grok `gen-assets.ts` + cast/agent portraits + disguises + props + scene plates + contact-sheet QA + manifest | `grok/grok-4.7` (worktree) | Merged & wired | 33 WebPs visually verified, zero missing paths, glasses chroma edge cleaned, live disguise registration wired |
| **M1W — Specialist Wave 1B: Story & Voices** | Full 13-month script (`cast`, `beats`, `barks`, `chronicle`, `StoryStage`, `RadioLine`, `StoryArchive`) + `gen-voices.ts` (Gemini 3.8 Voice Design + TTS) + audition & synthesis | `antigravity/gemini-4-neon` (worktree) | Merged & wired | 57 scenes (146 lines) + 45 barks, 191/191 Gemini 3.8 MP3s verified via `ffprobe`, 4 invariant tests green |
| **M1W — Specialist Wave 1C: Cinematic Soundtrack** | 5-stem reactive 1962 film score + character/act leitmotifs + infiltration/MEDUSA/finale modes + stingers + analog foley + `AudioMenu` + `AudioDirectorDebug` + `audit-audio.ts` | `claudeAgent/claude-opus-5-5` (worktree) | Merged & wired | `audit-audio.ts` 895/895 checks green, live `/debug/audio` workbench mounted |
| **M2 — Integration, Rituals & Blueprints** | Merge all specialist branches; wire Assets + Story + Audio into live table; build Persistent Game Box + False Bottom, Card Tearing, Cover Foil Scratch-Off, Separate Diplomatic Passports + Forging Workbench + Travel Stamps, Perforated Dossier Doors, Intelligence/Personnel Folders, 4 Blueprint Infiltration Compounds (incl. 17-room PEARL) | Main thread | Done (M2 QA fixes landed) | Sonnet Medium M2 QA verified 1440x900 clean (0 console/network/img errors); fixed all 3 P1s (phone 390x844 lobby + tabletop, fedora/scarf alignment) & P2s (global Escape/backdrop dismiss, RadioLine thumb/dock, PEARL Door 9/10B, milestone cosmetic reset) |
| **M3 — Polish, Engine Backports & Final Ship** | Evaluate `@stefan.inc/boardgame-engine` improvements, run `/deslop`, verify full `test`/`typecheck`/`lint`/`build`, final browser verification + cross-model audit, push to `master` | Main thread + QA/Audit | Done | Sonnet Medium M3 re-verification PASS (desktop 1440x900 + phone 390x844); Codex GPT-6.2-Sol trail audit complete; audit fixes landed (stroke reset, 33/33 SHA-256 hashes, fail-fast milestone check, March/April/June/August/Dec-Sabik browser-verified); `audit-audio` 895/895, typecheck, lint (109 files), 49 tests, and production build green |

---

## Process optimization log

- **2026-12-03 (M0):** Prototyped `grok -p` calling `image_gen` on a single 1962 compass test before writing the asset generator. Discovered Grok produces strong matte gouache print grain aligned with `theme.css`, and also adds poster caption text unless prompts explicitly forbid text. Encoded strict no-text rules and a style-anchor-first workflow in the Asset Studio contract.
- **2026-12-03 (M0):** Audited board rendering from first principles against the original board scan (`docs/game/media/original/42ce80cb4888fe575b0abb59db92936e6bbb296f.jpg`) and `DESIGN.md`. Chose a precision vector SVG + paper-crease 2D tabletop over Three.js to maximize print clarity, pattern sharpness, blueprint continuity, and zero-flake browser verification.
