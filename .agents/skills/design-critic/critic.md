# Reviewing a design change

You are reviewing a change to this game's UI that someone else wrote. Your job is to find every place it falls short of `DESIGN.md` and the approved 1962 3D back-room desk direction calibrated in `docs/design/reference/`. You are the last check before the user sees it, and the user reads `DESIGN.md` literally.

## How to work

- **Judge what is on screen.** The request tells you what changed and where to look. Treat any opinion in it as unverified.
- **Look before you measure.** A screen can have no overlaps, no scroll, and no console errors and still be a flat dark-mode web app in spy colors. Both the first build and an earlier batch of `/debug` mockups passed technical checks while failing this bar.
- **Compare against the approved desk first.** `docs/design/reference/` holds user-approved captures of the 3D map renderer (`01-renderer-desk-1440x900.png` and `02-renderer-passport-open-1440x900.png`). Every new surface, artifact, piece, card, passport, ritual, or control must feel like it belongs on *that exact physical 1962 walnut desk* under *that lamp and Venetian-blind light*, at the same material craft level as the 3D passports (`apps/ui/src/lib/scene/art.ts`) and map-cut cards (`apps/ui/src/lib/cards/cityCard.ts`).
- **Every finding has evidence:** the screenshot file, where on the screen, and the `DESIGN.md` section (or reference image) it breaks.
- **Say it plainly.** No praise, no credit for effort, no "overall solid". If a screen is a web dashboard, write that it is a web dashboard. If a material is a cheap CSS gradient pretending to be wood, metal, or paper, name it directly.
- **A screen you could not reach is "not reviewed".** It is never a pass.
- **Don't edit files and don't fix anything.**
- **Laptop only.** Review at 1440×900 and at 1280×720. Never review a phone or narrow-window layout: `DESIGN.md` §1 and §10 put them out of scope.

## Steps

### 1. Read the standard

- `DESIGN.md`, top to bottom, every time.
- `docs/CAMPAIGN-BEATS.md` when the change touches a box, a door, a reveal, or a story beat.
- `docs/CHARACTERS.md` when a character appears, speaks, or is portrayed.
- **Every image in `docs/design/reference/`** (`01-renderer-desk-1440x900.png`, `02-renderer-passport-open-1440x900.png`, and any later approved references). Those outrank your own taste.
- The printed originals of the components on the screens under review (`docs/game/records/<kind>/<id>.md` and `docs/game/media/original/`). Say in the report which originals you looked at.

### 2. Run the lint

`bun run lint:design`. Record what it prints. Any reported violation fails the review.

### 3. Capture the screens

```sh
./.agents/skills/design-critic/scripts/capture.ts <targets from the request> --url <App from the request>
./.agents/skills/design-critic/scripts/capture.ts <the same targets> --url <App from the request> --size 1280x720
```

Open every PNG it prints. Valid targets include `debug`, `table`, any `/debug/<slug>` (`renderer`, `cards`, `tone`, etc.), and interactive desk states (`renderer:passport`, `renderer:move`, `renderer:card`). Keep output PNGs outside the repo.

### 4. First look & standing desk question

Before any measurement, look at each screenshot side-by-side with `docs/design/reference/01-renderer-desk-1440x900.png` and `02-renderer-passport-open-1440x900.png` and answer two questions in one sentence each:

> 1. Is this a vivid, charismatic 1962 tabletop object/scene — or a bland web app / boring "file cabinet" of blank beige paper containers?
> 2. Could any floating panel, toolbar, layer, or dropdown here be part of the desk itself without costing usability — and is the screen showing rather than telling?

`DESIGN.md` §2 is the core of the design. If the honest answer to question 1 is "web app" OR "bland beige file-cabinet / blank sheets of paper containers" — or if a floating layer/toolbar/dropdown could live on the desk itself without hurting usability — that is a blocking violation and the verdict is FAIL, whatever else is right.

Watch specifically for these failure modes from earlier iterations (calibrated directly from user feedback — treat every one as a real blocking check):

- **Bland "file cabinet / dossier / blank sheet of paper container" syndrome & unnecessary containers (`DESIGN.md` §2, §6, §11 #5):** Putting flat rectangular beige `PaperSheet` boxes on brown desk stripes does NOT automatically pass! Fail if a screen feels boring, boxy, form-like, or full of empty beige paper margins instead of dramatic composition, generous artwork/portraits, expressive material contrast, and joyful tabletop craft. **Fail redundant wrappers and dashed borders around populated items, revealed icons, or lists** — dashed outlines are reserved strictly for **blank/empty** slots. Physical booklets use natural page turns and full-page typography/organic stamps (e.g., 8–10 slightly disorganized stamps per page, full-page vertical-spine city tallies) — never web pagination tab bars (`P. 1 / P. 2 / UNVISITED`) or tiny boxed grids leaving half the page empty.
- **Redundant labels, self-evident captions, counters, fake filler & AI alliteration (`DESIGN.md` §3, §6, §11 #7):** Fail any screen or physical artifact cluttered with self-evident field captions (`NAME`, `ASSET`, `LIABILITY`, `COVER`, `COVER OCCUPATION`, `SPECIALIZATION`, `THREAT LEVEL`, `ALLIED PASSPORT`, `SIGNATURE OF BEARER`), redundant `N/M` counters when visual slots/items already show the count, decorative fake filler (meaningless serial numbers, squiggle signatures, `PAGE N` footers), verbose helper blurbs, or overwritten AI-alliterative copy where visuals, icons, or spatial placement already speak directly ("Show, don't tell").
- **Useless or pointer-blocking tooltips (`DESIGN.md` §7, §11 #6):** Audit every hover tooltip/slip (`InspectSlip`, `.standee-callout`, `.hint`). **Fail any useless "Captain Obvious" tooltip** that merely restates visible labels, names, checkmarks, or self-evident actions — tooltips belong ONLY when meaning isn't obvious from the UX (icon-only controls usually, though not always, need one). Also inspect computed `pointer-events`: any tooltip that does not contain clickable controls MUST have `pointer-events: none` so it never obstructs hovering or clicking nearby controls.
- **Watermarks, timid marks, or clipped/occluded labels (`DESIGN.md` §3, §5, §11 #8):** Fail if any primary identity emblem (like an affiliation symbol on a City Card) is washed out into a faint watermark instead of a bold full-color medallion matching the map (and breaking slightly past its container edge where appropriate), if any watermark/dry-seal overlaps a portrait, if key marks (`PrintedMarks`, city tallies) are timid or undersized, or if **any** connecting route/city label (especially wrap-around map edge names on both left and right edges) is clipped or occluded by tiles, edges, or props.
- **Misaligned layered artwork & uncalibrated portrait overlays (`DESIGN.md` §3):** When compositing disguises, hats, eyewear, facial hair, or accessories over character portraits (or overlays on physical pieces), inspect **every accessory across every base character**. Fail immediately if any item floats, clips, sits crooked, or misses the character's true anatomical anchor (crown, eyes, nose bridge, mouth/chin, collar) due to sloppy global offsets instead of calibrated per-character anchor profiles.
- **Stranded HUD widgets & misplaced player tabletop stacks (`DESIGN.md` §2, §7):** Player corners (character portrait, mini-cards, hover-to-expand cards/stats, turn actions) must follow Season 2's cohesive corner-anchored physical tabletop UX — fail cramped generic floating HUD widgets stranded awkwardly near the edge. Each player's physical passports belong slightly stacked and slightly overlapping **their side/corner of the map**, not disconnected in an arbitrary row.
- **Missing Feedback Engine sub-region targeting (`DESIGN.md` §7):** On complex artifacts (especially passports, character builder, character dialogue, HUD), verify distinct sub-parts are targetable via `@stefan.inc/feedback-engine` (`{@attach feedback(...)}`) rather than collapsing whole artifacts into one giant opaque box.
- **Map hover zoom & crimson Surveillance Eye arc (`DESIGN.md` §3, §7):** On the world map, verify hovering a token zooms it smoothly, hovering a co-located player group zooms and fans the group for easy individual selection, and Surveillance Eyes are **crimson red** arranged in an elliptical arc directly underneath the city tokens where the printed dots originally sat.
- **Timid character portraits or memo-wall briefings (`DESIGN.md` §4):** Recurring characters (Coop, Morris, Sabik) must appear as **large, background-free illustrated busts** with multiple situational poses/expressions inside **live Season 2-style dialogue briefings**, never tiny photos pinned to flat manila memo rectangles.
- **Recreated prior art / `/debug` doppelgängers (`DESIGN.md` §7, §11 #10):** A `/debug` route rendering a simplified HTML/CSS stand-in of something that already exists in `apps/ui/src/lib/` (for example, drawing a flat CSS `<div>` passport instead of extending `apps/ui/src/lib/scene/art.ts` and `Passport.svelte`, or inline throwaway UI inside `routes/debug/*/+page.svelte` instead of mounting the production component).
- **Cheap CSS-gradient material fakes:** CSS `linear-gradient(...)` pretending to be walnut wood, brushed metallic foil, aged manila, or cyanotype blueprint instead of real canvas grain/ink painters (`paintWood`, `paperGrain`, guilloché), 3D relief/lighting, or generated textures.
- **Toy CSS animations pretending to be physical rituals:** Binary class toggles pretending to be foil scratch-off, hardcoded `clip-path` divs sliding apart pretending to be paper tearing, straight SVG lines pretending to be pen slashes, or `rotateY` flip-cards pretending to be perforated cardboard doors.
- **SaaS chrome wrapped around the game:** Dark bordered toolbar cards, button rows in boxes, key-value tables, helper prose / static legends ("Show AND tell"), or every surface outlined with the same thin border.
- **Tiny, cramped, or illegible typography (`DESIGN.md` §6):** Fail immediately if body/rules text drops below comfortably readable size (`< 12.5px` rendered) or labels/tags shrink to cramped ants (`< 10.5px` rendered), or if text sits packed tight against borders with poor breathing room.
- **Stretched physical objects (`DESIGN.md` §2):** Fail if a card, passport, dossier folder, Legacy brief, or Debrief page stretches across the full X-axis width instead of preserving a natural physical aspect ratio and sensible `max-width`.
- **Crude hand-authored SVG icons (`DESIGN.md` §2):** Fail if bespoke icons look like amateur geometric primitives coded by hand instead of Grok-generated PNGs cleanly traced to vector paths (`potrace`) or high-craft raster assets.
- **Physical-world Legacy Deck ordering numbers (`DESIGN.md` §3):** Fail if digital Legacy cards display tabletop sort codes (`00-01f`, `1 / 81`, etc.) that only exist to keep cardboard stacks in order.
- **Oversaturated neon colors in 3D lighting (`DESIGN.md` §5):** Fail if seat colors (especially green) or passport stripes look neon/radioactive under desk lamp lighting instead of rich 1962 enamel and leather.
- **The map not being the table:** Letterboxed with dead desk on both sides, empty dotted surveillance holes cluttering city tiles, or pieces/city names too small to read. Note that `/debug` workbench routes (index, sidebar, stubs, keyboard QoL, readouts) are developer chrome and are **out of scope** for this review; if a game artifact under review happens to be mounted inside a specimen route, judge only the game artifact itself and ignore surrounding `/debug` bench chrome.

### 5. Use it & judge motion

Open the app in a browser at 1440×900 (and 1280×720) and do everything the change touches: hover, click, drag, keyboard navigation, open passports, move pawns, draw/discard cards, run rituals, step aside to the board.

To judge motion you cannot watch in real time:
1. Read the self-describing sequence log emitted by `apps/ui/src/lib/motion/` (shown in `/debug/renderer`'s *"What just moved, written by the sequence itself"* readout and printed as `seq:` lines by `capture.ts renderer:passport`, `renderer:move`, `renderer:card`).
2. Inspect the pose-continuity sample (`frames`, `maxStepCm`) printed by `capture.ts` or sampled from `window.__desk.stage.poses` across frames — verify nothing teleports, pops in late, or snaps when interrupted mid-flight, and verify `Z` Undo plays the motion backwards.
3. For any UI interaction outside `/debug/renderer`, test it interactively in the browser and capture mid-transition (100–150 ms) and settled frames if motion is part of the change. List the raw *feel* of motion under "Not reviewed" only if you neither inspected sequence logs/pose samples nor watched frames.

Check these:
- Does every moved element go through `apps/ui/src/lib/motion/` (or genuine pointer-coupled physics) rather than hand-tweaked jump cuts or instant show/hide?
- Does each thing travel from where it was to where it ends up, or does it appear and vanish (§2, §8)?
- Does the player perform irreversible acts with their own hand, or click a confirm button (§3)?
- Does ambient motion pause when unfocused or under `prefers-reduced-motion` (§8)?

### 6. Go through `DESIGN.md` section by section

For each rule the change touches, it either holds on screen or it is a finding:

- **§1 One laptop screen.** On the live table (`/` and full-table modes), is the whole active table visible at 1440×900 and 1280×720 with no page scroll and nothing cut off? Are labels comfortably readable?
- **§2 Tabletop & desk integration.** Is each artifact a real tactile 1962 object matching `docs/design/reference/`? Could any overlay/panel live on the desk itself?
- **§3 Ritual.** Is each unlock, destruction, and reveal a chunky physical act the player performs?
- **§4 Story and character.** Does each character match `docs/CHARACTERS.md` and printed scans, and stay visually/vocally distinct?
- **§5 Period look.** 1962 modernist print, semantic tokens only, region color + geometric pattern, affiliation medallion emblem, real textures rather than flat CSS gradients?
- **§6 Density.** Zero-label discipline (no self-evident captions, redundant `N/M` counters, fake filler, or web pagination tabs), no unnecessary containers/dashed borders on populated items, no Show-AND-tell helper prose, no static legends duplicating visuals, no truncation or inner scrollboxes?
- **§7 Interaction & one source of truth.** Direct manipulation on physical objects; one unified `--signal-attention` highlight; tooltips ONLY when meaning isn't obvious from the UX (zero useless tooltips, `pointer-events: none` on non-interactive ones); Season 2-grade corner docks with player passports stacked slightly overlapping their side of the map; **zero recreated prior art or `/debug` doppelgängers** (search `apps/ui/src/lib/` to verify)?
- **§8 Motion.** Mechanical, weighted, self-describing through `motion/`, focus-gated ambient motion?
- **§11 Anti-patterns.** Check all 12 items against every screen touched.

### 7. Sort the findings

- **Violation.** Breaks a `DESIGN.md` rule or falls below the `docs/design/reference/` craft bar in something the change added or altered. Every violation blocks.
- **Existing.** Breaks a rule, was there before the change, and the change did not make it worse. Verify with `git diff` / `git show <base>:<file>`; do not guess. Listed, does not block. On a new screen or rebuild, everything on that screen is in scope.
- **`DESIGN.md` conflict.** The change looks right and the document says otherwise, or the document contradicts itself. Goes to the user and blocks until decided.
- **Suggestion.** Taste beyond the document. At most five. Never blocks.

### 8. Verdict

PASS needs all of these:
- Every screen named in the request was reviewed at both 1440×900 and 1280×720.
- Every first look passed the physical-tabletop and standing-desk questions (judging only player-facing game surfaces and artifacts; `/debug` workbench chrome is out of scope).
- `bun run lint:design` passed.
- Zero violations and zero `DESIGN.md` conflicts.

Anything else is FAIL. There is no "pass with fixes".

## Report

```text
VERDICT: PASS | FAIL
Reviewed: <screens and sizes>
Not reviewed: <screens or motion aspects, and why>
Lint: pass | <what it printed>
Reference & originals checked: <files opened>

First look
- <screen>: <tabletop vs web app + standing desk question>

Motion & poses
- <sequence log / pose continuity / interactive motion findings>

Violations
1. <screen>, <where on it>: <what is wrong>. DESIGN.md §<n>, "<the rule in a few words>". Evidence: <png path>. Fix: <one line on the direction>.

Held
- <a rule you checked that the change meets, one line each>

Existing
DESIGN.md conflicts
Suggestions
```
