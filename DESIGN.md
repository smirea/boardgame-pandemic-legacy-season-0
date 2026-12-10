# Design Language: Pandemic Legacy — Season 0

> **How to use and enforce this document**
> This is the living design vision for **Pandemic Legacy: Season 0**—defining the physical metaphor, 1962 visual language, information density, interaction rules, motion feel, and tradeoffs for every client surface.
>
> Whenever you build or change any interface, interaction, or animation:
> 1. **Search for prior art and extend the one source of truth.** Never recreate a component, canvas painter, 3D part, or motion effect that already has prior art in `apps/ui/src/lib/` (or a shared package). Look up the existing implementation first and update that single source of truth to fit all use cases (live table, overlays, archives, and `/debug`). Write a 3-line pre-build artifact brief before coding (prior art reused/extended, printed scans inspected, real material/motion mechanism—no CSS-gradient material fakes or `/debug` doppelgängers).
> 2. **Follow `DESIGN.md` and push back when a request conflicts with it.** If an ask goes against these guidelines, call out the conflict directly so we decide whether to **adhere to the guidelines** or **update `DESIGN.md` and refactor affected surfaces to stay consistent**. Never silently drift.
> 3. **Keep `DESIGN.md` current.** Update this file in the same change whenever the design language evolves.
> 4. **Pass the design critic on new work and major design changes.** Always pass `bun run lint:design`. When creating a new player-facing surface, component, artifact, or ritual—or significantly updating a design or layout—get a PASS from a fresh Gemini 4 Neon agent under the `design-critic` skill ([.agents/skills/design-critic/SKILL.md](.agents/skills/design-critic/SKILL.md)). Skip the critic for small tweaks, QoL fixes, and `/debug` workbench routes.
> 5. **Always use semantic names.** Raw colors, concrete font families, elevation shadows, motion curves, and z-index layers live in one place—the code tokens in [apps/ui/src/routes/theme.css](apps/ui/src/routes/theme.css) and [apps/ui/src/lib/design/tokens.ts](apps/ui/src/lib/design/tokens.ts). Never duplicate raw values or font names in `DESIGN.md` or inside UI components.

---

## 1. Product Vision & Audience

- **Built for trusted friends at a shared virtual table (plus solo multi-hand):** Skip public-platform overhead (user accounts, public room browsers, matchmaking, server-side anti-cheat). Spend that craft budget on physical presence, fluid motion, adaptive audio, and deep quality of life.
- **One laptop screen, zero page scrolling:** A board game is a spatial object meant to be read at a glance. Design uncompromisingly for laptop viewports so the entire active table—map, operations, seats, hand, and key tracks—fits cleanly on one screen with no full-page scroll. The reference viewport is **1440×900**, and the table must hold at **1280×720**. Phones, tablets, and narrow windows are out of scope: no layouts, breakpoints, testing, or review for them.
- **Faithful to the box, native to the screen:** Preserve 100% of Season 0's rules, espionage atmosphere, and printed ephemera while letting the digital medium shine—live deck probabilities, Threat-deck memory, spoiler-safe unlocked rules and Debrief archives, instant undo (with playful table consensus when undoing revealed hidden information), and an unobtrusive in-place peek at the original printed scan for any component.
- **One crafted default:** Ship one opinionated, cohesive experience (single Situation Room dark theme, full story, deliberate pacing, sound on with persisted mute/volume) rather than fragmenting the design behind preference toggles.

---

## 2. A Tabletop Game Brought to Life

The core design goal is **a physical 1962 tabletop game brought to life**—not a web dashboard wearing a spy skin.

- **Physical inspiration everywhere:** UI elements should draw directly from the real physical objects on a 1962 intelligence desk—a folded paper world map, a persistent physical Game Box, manila folders, briefcases, diplomatic passports, airline luggage tags, vintage matchbooks, paper clippings, architectural blueprints, ink stamps, perforated dossier doors, and metallic scratch-off foil. **Respect real physical proportions:** cards, passports, dossiers, Legacy briefs, and Debrief pages must carry authentic physical aspect ratios and sensible `max-width` bounds—never stretched infinitely wide across the viewport.
- **No hand-drawn crude SVG icons:** Never hand-code complex icons from raw SVG primitives. Generate crisp black-on-white icon art via Grok (`grok-imagine-image-2.0`) and trace it cleanly to vector paths (`potrace`) so every symbol, weapon, disguise, and emblem has sharp, authentic 1962 print craft.
- **Object permanence — elements always move, never disappear:** Nothing pops into existence out of thin air or blinks away into nothingness. Pieces lift and travel across routes; drawn, played, or discarded cards glide between actual decks, hands, and discard stacks; paper clippings, reports, and notes physically slip into the Intelligence Folder, Personnel Folder, or briefcase with a crisp, high-quality animation of that happening; sealed dossier doors and safe deposit boxes open and lay their contents onto the table.
- **Natural tabletop spreads:** Whenever multiple items are presented together—card selections, unboxing spreads, reveals, archives, or component pickers—lay them out across the viewport as if spread or scattered naturally across a real tabletop (clean spatial breathing room, subtle organic angle/elevation, dynamic scaling to fit), never trapped inside scrolling tables or cramped listboxes.
- **Boxless, full-bleed table — never boring "file cabinet / blank paper container" layouts:** Float game objects directly over the desk and map with minimal peripheral chrome. Manila and security paper are tactile materials, *never* an excuse for bland beige rectangular containers, boxy form rows, or empty dead-paper voids. Every screen must carry strong focal hierarchy, bold graphic presence, dramatic illustration/3D depth, and expressive tabletop craft — let artifacts (stamps, oversized portraits, busts, lifted cards, reticles) break past rectangular bounds rather than sitting neatly inside sterile file-cabinet boxes.

---

## 3. Ritual, Destruction & Dramatic Tension

Playing a legacy board game with friends across a dozen sessions is remembered for its **rituals, shocks, betrayals, and irreversible acts**. A digital adaptation must not streamline those moments away into polite popups or instant state swaps; the tactile friction and pacing *are* the emotional payoff.

**Give players the physical ritual — especially the Game Box.** Whenever the campaign unlocks a safe deposit box, peels a numbered dossier door, scratches silver cover foil, files a field report, or destroys a component, players should perform a deliberate tactile action themselves rather than watching a toast announce the result. Keep a persistent **Game Box** right at the edge of the desk from the very first session so players repeatedly open its lid, reach into its tray, and pull out components by hand across the campaign. Building that ordinary, familiar muscle memory is what earns the game's unforgettable "hidden in plain sight" reveals—most famously when players reach back into the box they have taken for granted all year, discover something missing, and physically pry apart its false bottom to uncover a massive hidden dossier.

**Make irreversible acts chunky, unhurried, and shared — with players picking their destruction weapon of choice.** Destroying a card, file, or unopened box should feel physical, tactile, and playfully memorable: whenever a ritual asks players to destroy a component, **let them pick their weapon of choice first** (giant tailor's shears to cut, mechanical office shredder, wooden match to ignite and burn to ash, bare hands to rip along ragged paper fibers, acid flask to dissolve) and let the chosen tool **just work directly on the artifact with zero guides or prose instructions** (one unified tactile UX across all destructive acts). Scratching cover foil rubs away metallic residue to reveal what lies underneath; burning an alias slams a permanent ink stamp across the passport; losing a contact strikes them out with a heavy pen line. Scale animation duration to emotional weight—routine turns stay brisk, while major character introductions (distinct stationery, portrait clip-in, tonal shift), plot twists, moral forks, and box unboxings take unhurried, synchronized beats so everyone at the virtual table reacts together.

**Don't copy physical compromises that spoil surprises or clutter the screen — use the digital medium to heighten them.**
- **Separate passports unlocked on reveal + multi-page travel-stamp booklets:** Each agent begins with **one single diplomatic passport**—an embossed leather cover (operative's name embossed straight into the leather with no plastic tag; distinct per-affiliation cover heraldry instead of identical wreaths/circles) opening to their identity spread featuring a **large, clean, watermark-free operative portrait** (never stamped over with a dry-seal logo or shrunk to a postage stamp), backed by a **multi-page visa/travel-stamp booklet** showing a clear stamped-city counter (`N / 48`) across multiple stamp pages, with the **final page always listing missing cities grouped cleanly by region**. When new identities unlock later in the campaign, they arrive as brand-new, distinct physical passports.
- **Drop physical-world bookkeeping (keep iconic visual clarity):** Never print Legacy Deck ordering numbers (`00-01f`, `1 / 81`, etc.) on digital Legacy cards (those exist only so cardboard decks stay sorted in a box). Never print empty dotted surveillance holes on the world map—place **crimson-red 3D Surveillance Eye tokens** directly onto monitored cities in a neat elliptical arc right underneath the standing tokens where the printed dots originally sat.

**Make dire moments felt across the whole desk.** Tension should never rely on text warnings alone. As Threat Level climbs, cities prime with agents or biological contagion, satellites lock onto regions, cover pips dwindle toward a burn, or the campaign reaches its single-chance finale, layer restrained atmospheric shifts across the table: subtly deepening desk lighting and vignette, focus-gated tension pulses on primed spaces, deliberate pauses before high-stakes flips or chain outbreaks, and an adaptive 1962 score that tightens from cool espionage swing into stark dread (and drops to near-silence before pivotal confrontations).

### Translating Physical Unlocks & Storyboarding Progression

Opening boxes and doors is where physical-to-digital friction hurts most if handled carelessly. Keep the wonder of discovery without cluttering the screen or overwhelming what players can follow at once:

- **Audit every physical component (Keep / Drop / Translate):** Never blindly port every printed piece from a box or door. Keep items that carry real mechanical or thematic weight, **drop** physical-only bookkeeping crutches (redundant printed reminders, duplicate reference-card stickers, cardboard dividers), and **translate** components that belong in a cleaner digital-native form (such as live UI affordances or separate passports).
- **Storyboard every progression sequence before implementing it:** Players can track only one beat at a time on screen. Before building any box opening, door unlock, or multi-step story reveal, explicitly storyboard its beat order, pacing, physical-to-digital pruning/translation, and exact landing destinations.
- **Make origin, meaning, and resting home unmistakable:** Every unlocked item must travel one continuous, legible arc—**emerge from its source** (Game Box or Dossier Door) → **display clearly so its effect registers** → **land in its permanent resting home** (tokens and permanent safehouses settle into their supply pool or city; cards fly into the exact deck or reserve they join, followed by a visible shuffle animation whenever a deck is shuffled; files slide into their folder).
- **Reveal new mechanics and new UI chrome with an emphasis pause:** Whenever an unlock introduces new persistent interface chrome (a new action, tracker, supply tray, passport stack, or compound view), never sneak it in silently behind an overlay. Animate the new chrome taking shape in its real resting position and hold a deliberate mini-pause so every player registers what just changed on their table before the sequence moves on.

> **Campaign choreography & character bibles (spoilers):** See [docs/CAMPAIGN-BEATS.md](docs/CAMPAIGN-BEATS.md) for the storyboard checklist and month-by-month choreography map, and [docs/CHARACTERS.md](docs/CHARACTERS.md) for recurring character profiles and voice direction.

---

## 4. Story, Character & Voice Direction

Pandemic Legacy: Season 0's narrative is a core pillar of the experience, and the digital edition will expand on the printed box with expressive character presence, voice, and connective flavor text. Keep the entire cast and story **cohesive, homogeneous, and grounded in 1962**:

- **Lore-accurate 1962 worldbuilding, updated for the medium:** Keep canonical characters grounded in the source game's lore and era while reimagining their presentation to shine in a digital tabletop medium. Any newly authored flavor text or original characters added beyond the printed box must fit naturally and homogeneously into 1962 Cold War intelligence—no modern anachronisms or forced ideological checkboxes.
- **Multi-dimensional characters, never one-note caricatures:** Especially for characters who span multiple months, never flatten someone to a single trait. Intertwine contrasting facets so personality dimensions play off each other (for example, a demanding boss who also shows sharp competence, dry wit, and reluctant respect; or a warm mentor carrying cold Cold War pragmatism underneath).
- **Profile-governed generation (`docs/CHARACTERS.md`):** Maintain a written **Character Profile** in [docs/CHARACTERS.md](docs/CHARACTERS.md) for every character who appears with any frequency. Whenever generating portraits, voice lines, or new flavor text for a character, generate strictly against their profile so tone, look, and characterization never drift across sessions.
- **Strict distinctness in voice and appearance:** No two recurring characters should ever feel too similar—every cast member owns an unmistakable lane across visual silhouette, age, wardrobe, vocal register, and speech cadence. Cross-check the roster matrix in [docs/CHARACTERS.md](docs/CHARACTERS.md) before casting or adding anyone new.
- **Large background-free character busts with situational poses & dialogue briefings:** Main recurring characters (Cooper, Dr. Morris, Agent Sabik) appear as **large, dramatic, background-free illustrated busts** with **multiple poses and expressions** matched to the story beat (commanding, warm, grim, stern, impressed, shadowed, unmasked), staged as **live character dialogues** (inspired by Season 2's full-height flanking busts with active-speaker illumination, receding listener silhouettes, and pointed speech bubbles) rather than tiny headshots pinned inside blank manila memos.
- **Tactful voice pacing & commanding casting:** Write spoken lines to be heard, not recited like essays, and respect players' attention spans. Frequent or talkative characters **must never have slow, droning voices**—aim for crisp, natural conversational-to-brisk delivery (clear and composed, not frantic), reserving deliberate pauses strictly for rare, short dramatic turning points. Give Cooper a J.K. Simmons / J. Jonah Jameson voice and cadence: a punchy, gravelly, brassy mid-baritone newsroom bark with rapid-fire clipped staccato pacing and zero slow movie-trailer drawl.

---

## 5. Period Aesthetic & Single Token Source of Truth

Season 0 takes place in **1962** during the Cold War—Department of Sabotage Field Manual `N4245.3`, Debrief Book `N4245.4`, covert travel under forged passports, and Project MEDUSA.

Its graphic identity is **1962 Mid-Century Modernist Espionage**: Saul Bass poster geometry, Swiss International Typographic grids, mid-century airline ephemera, government field manuals, manila dossiers, and cold-war industrial print. It is cooler, sharper, inkier, and more geometric than Season 2's warm antiquarian chart, and explicitly avoids neon cyberpunk or faux-CRT spy-terminal clichés.

All concrete colors, font families, shadows, motion curves, and z-index layers live strictly in:
- [apps/ui/src/routes/theme.css](apps/ui/src/routes/theme.css) — CSS custom properties and Tailwind theme bindings
- [apps/ui/src/lib/design/tokens.ts](apps/ui/src/lib/design/tokens.ts) — Typed semantic token registry (linking `@repo/game` IDs to semantic tokens, patterns, and icon kinds) plus live CSS resolution for Canvas/WebGL layers

Every component, style rule, and design discussion uses these **semantic token names**:

### Materials & Surfaces
- **Situation Room Desk (`--surface-desk`, `--surface-chrome`, `--surface-panel`, `--surface-reference-card`):** Cool, quiet dark peripheral frame so the bright board and paper artifacts carry the screen. Paired with `--ink-primary`, `--ink-muted`, `--border-subtle`, and `--border-strong`.
- **Folded Map (`--surface-map-ocean`, `--surface-map-land`, `--surface-map-margin`, `--line-map-crease`):** Bright tactile paper map with crisp crease seams and generous contrast for pieces and routes.
- **Manila & Security Paper (`--surface-manila`, `--surface-manila-deep`, `--surface-security-paper`, `--surface-liability`):** Loose sheets laid over the desk—dossiers, briefings, Debrief Book entries, Operations tabs, Game Calendar, and open passport interiors—using `--ink-paper`, `--ink-paper-muted`, `--ink-liability`, and `--border-paper`.
- **Diplomatic Passport Leather & Foil (`--surface-passport-allied`, `--surface-passport-neutral`, `--surface-passport-soviet`, `--ink-passport-foil`, `--surface-cover-foil`):** Distinct embossed leather covers for each affiliation's separate passport booklet, backed by travel-stamp pages inside and metallic scratch-off foil for concealed cover pips.
- **Infiltration Blueprint (`--surface-blueprint`, `--surface-blueprint-deep`, `--ink-blueprint`, `--border-blueprint`):** Crisp architectural floor-plan stock whenever a pawn leaves the world map to infiltrate an indoor compound (such as Sabik's Safehouse or PEARL).

### Typography Roles
Three semantic typographic voices (self-hosted and wired in [apps/ui/src/routes/layout.css](apps/ui/src/routes/layout.css) and [apps/ui/src/routes/theme.css](apps/ui/src/routes/theme.css)):
- **Default UI & Rules (`--font-ui`):** Clean mid-century geometric sans for controls, passport labels, action prompts, and readable rules copy.
- **Display & Headlines (`--font-display`):** Bold squared-condensed industrial display for city titles, operation headlines, calendar headers, and high-stakes alerts (`ESCALATION`, `STOP`, `ALIAS BURNED`).
- **Typewriter & Telemetry (`--font-typewriter`):** Authentic mechanical monospace (with `tabular-nums`) for narrative briefings, Debrief Book flavor quotes, stamped classifications, card index codes, and live numeric odds.

### Orthogonal Semantic Identities (Never Color Alone)
Season 0 tracks several overlapping identity axes at once, so **color is always reinforced by pattern, silhouette, or icon** via `REGION_TOKENS`, `AFFILIATION_TOKENS`, and `SEAT_TOKENS`:
- **Six Regions (`--region-*` + `--region-*-tint` + mandatory geometric pattern):** Each of the six regions pairs its muted 1962 archival hue with an unmistakable geometric pattern (`stripes`, `chevrons`, `diamonds`, `crosses`, `scallops`, `waves`) so every city tile, card, and objective band separates cleanly without relying on color alone.
- **Three Affiliations (`--affiliation-medallion` + `--affiliation-allied` / `--affiliation-neutral` / `--affiliation-soviet`):** Always rendered as high-contrast silhouettes (`compass-star`, `globe`, `hammer-sickle`) inside a dark circular medallion.
- **Four Passport Seats (`--seat-black`, `--seat-green`, `--seat-pink`, `--seat-white` + rim tokens where needed):** Restrained 1962 enamel tones (never neon/oversaturated under 3D lighting) carried across **background-free Character Silhouette Standees** (laminated transparent-background cutouts of each player's live customized operative portrait + disguise mounted in a weighted stand with no rectangular photo frame or tiny unreadable nameplate; when 2–4 operatives share a city, they share **one unified multicolor segmented stand** and fan gracefully out of it; hovering any piece highlights a seat-colored outline around the silhouette and lifts a crisp legible alias name + affiliation/passport emblem above it), **3D travel vehicle morphs** (1962 Spy Roadster, land-avoiding Coastal Spy Launch between any two coastal cities, and Twin-Prop Covert Airliner carrying the operative's live face), corner passport slips, live cursors, map annotations, and **character-portrait table voting**.
- **Dual-Era Signals & One Active Attention Signal:**
  - Espionage threats, surveillance, incidents, and burn stamps use `--signal-espionage` / `--signal-espionage-deep`.
  - Classified Legacy dividers and Debrief Book accents use `--signal-classified` / `--signal-classified-deep`.
  - Biological MEDUSA contamination and outbreaks use `--signal-medusa`, staying sharply distinct from espionage alerts.
  - Compound/blueprint actions use `--signal-blueprint`.
  - **One unified interactive attention signal (`--signal-attention` + `--signal-attention-halo`):** Every place the player can or should act next uses the same high-luminance reticle/highlight treatment so it reads clearly over every region color and never competes with passive risk cues.

---

## 6. Information Density

Optimize for **immediate spatial scannability at rest, deep precision on demand**:

- **Show, don't tell — cut descriptions and AI alliteration:** Communicate state through spatial placement, oversized visuals, icons, color+pattern, and physical movement instead of prose. Aggressively eliminate explanatory subtitles, redundant section headers, static legends, filler blurbs, and overwritten AI alliteration whenever the visual state already speaks for itself.
- **Resting state carries only live play essentials:** At rest, the tabletop shows the board state, pieces, active objectives, compact corner seats, hand, and top-level counters—clean enough to read the entire geopolitical situation in one sweep without visual noise.
- **Progressive depth without leaving the table:** Secondary detail—exact deck probabilities, known intensified Threat cards, full alias assets/liabilities, card uses, locked action refusal reasons, and original scan peeks—lives one hover or click away in rich, non-disruptive overlays rather than permanently cluttering the board.
- **Universal inline symbology:** Whenever rules or status text references a recurring game concept (affiliation, agent, team van, safehouse, surveillance eye, target bullseye, cover pip, disease cube, Debrief reference), render its consistent color-matched inline symbol rather than plain text.
- **Legible typography floor — never cramped micro-type:** Every player-facing body/rules line must be effortlessly legible (`>= 13px`–`14px` at `1440×900`, holding clearly at `1280×720`) and every label/badge must stay readable (`>= 11px`–`12px`) with comfortable breathing room. Never shrink text to unreadable `9px–10px` ants to cram excess chrome into a corner.
- **Fit cleanly, never truncate or scrollbox:** Dynamic sizing and responsive tabletop spreads replace `...` truncation and inner scrollbars.

---

## 7. Standing Interaction Rules

Prefer broad, consistent interaction rules that apply uniformly across every surface:

- **Hover to inspect & zoom, click to act (non-blocking tooltips):**
  - Use custom hover interactions broadly across the table to reveal extra context, cross-link related board elements, preview targets, or expand compact resting views.
  - **Map hover zoom:** Hovering an individual map token smoothly zooms it for effortless inspection; hovering a group of co-located player tokens smoothly zooms and fans out the entire group so picking any individual operative is effortless.
  - Custom hover inspection is **mandatory** on any ambiguous element and on all icon-only actions or buttons.
  - **Never use the native HTML `title` attribute** or allow native browser autofill popups anywhere in the game—every tooltip is a styled, game-native hover surface mounted in the browser Top Layer (`popover="manual"` with live viewport edge clamping, never `position: absolute` trapped inside transformed containers). **Any tooltip that does not contain clickable controls MUST set `pointer-events: none`** so open tooltips never block clicks or intercept pointer travel across adjacent elements.
- **Fine-grained Feedback Engine targeting:** Follow `.agents/skills/feedback-accessibility/SKILL.md` across every major screen so distinct sub-regions (e.g., passport cover stack, portrait, cover pips, occupation, specialization, assets, liabilities, visa spreads, forge studio sections, dialogue flanks, HUD clusters) carry clean accessibility semantics and `{@attach feedback(...)}` tags for precise Alt+Meta+click targeting.
- **Direct manipulation on physical objects:** Interact directly with the map, blueprint rooms, pieces, cards, folders, Game Box, and passports. Never substitute modal option lists or dropdowns when clicking or dragging a real tabletop object can carry the action.
- **Zero friction on repeatable moves, anchored deliberate choices:** Cheap repeatable actions execute in a single click (repeating or undoing beats quantity dialogs). Surface only legal moves by default, tuck unavailable actions away with engine-derived reasons on inspection, and anchor multi-step turn choices in one stable ergonomic zone.
- **Single legality oracle:** Derive every legal target, affordance, and refusal explanation directly from `@repo/game`'s `reject()` and `options`—never duplicate game rules in UI code.
- **Always let players see the board:** Every full-screen overlay (lobby, briefing, Debrief Book, dossier unboxing, upkeep, group vote) provides an effortless step-aside to inspect and pan the live map before deciding.
- **Single UX grammar & prior art first:** Aim for one cohesive way to display each class of item, handle each kind of interaction, and render recurring visual effects—for example, one highlight effect across targets, one hover-inspection pattern, one consensus control, and one canonical production component per physical artifact reused identically across live play, briefings, pickers, archives, upkeep, and `/debug`. Treat this as a guiding principle rather than a rigid straightjacket: don't force genuinely distinct concepts into the same mold, but always check for prior art in the codebase before inventing a parallel UX or effect.
- **Shared table presence & character-portrait consensus grammar:** Anchor player seats consistently around the corners (local player in a fixed home corner), share live peer cursors and temporary map pings, witness story and crisis beats in sync across all screens, and render **every table vote with each operative's character portrait and surname underneath**—voted seats lift and expand cleanly above the UI edge as a deliberate tabletop effect, while missing seats render as crisp hollowed outlines (collapsing cleanly in solo play and never deadlocking on an idle player).

---

## 8. Motion, Ambient Life & Sound

- **Cue-driven choreography, unblocked rules:** `@repo/game` advances synchronously and emits ordered `AnimationCue[]` (`packages/game/src/timeline.ts`). The UI sequences animations reactively from that stream without locking engine state behind timers—guaranteeing snappy input, automatic peer/replay parity, and clean skips on reload, undo, or replay seek.
- **Mechanical 1962 motion feel (`--duration-*`, `--ease-mechanical`):** Favor crisp, physical weight over bouncy UI springs—card slides across a desk, chunky paper tearing, decisive ink-stamp impacts, metallic foil scratch-offs, smooth route travel and dashed flight arcs, perforated dossier peels, and papers gliding smoothly into their folders or briefcases. Scale duration to dramatic stakes: routine moves stay brisk; Escalations, Incidents, Outbreaks, Cover Burns, and major Legacy reveals earn deliberate pauses.
- **Performant, focus-gated ambient animations:** Subtle ambient motion and pulses (active attention reticles, gentle radar rings, active crisis tension cues) are encouraged to keep the tabletop feeling alive—provided they stay compositor-cheap (transform/opacity, zero layout thrash) and **run only while the tab is visible and focused** (automatically paused via `data-ambient-animation` / `html[data-window-inactive]`, and honoring `prefers-reduced-motion`). Heavy canvas/WebGL scenes still render on demand and halt completely in inactive tabs.
- **Period soundscape (when audio is added):** Adaptive 1962 cool-jazz / espionage tension bed that responds to Threat Level and shifts subtly when biological MEDUSA threats emerge, paired with crisp analog foley (paper slide, paper rip, folder tuck, box lid lift, typewriter clack, metallic scratch, rubber stamp thump, radio click) and expressive, crisply paced voiced briefings governed by [docs/CHARACTERS.md](docs/CHARACTERS.md)—verifiable offline, paused cleanly when tabs hide, and hushed during fast-forward replays.

---

## 9. State Architecture, Persistence & Verification

- **Clean state separation:**
  1. **Authoritative game & campaign state:** `@repo/game` `World` / `PlayerView` (saved, diffed, undoable).
  2. **Table & persisted social state:** Reload-persistent seat assignments, passport claims, **player map drawings** (stored in the save file using a compact, efficient stroke representation such as quantized/delta-encoded polylines keyed by seat so erasing removes only your own marks), and **pure-flavor passport travel stamps & regional achievements**—all surviving across sessions without bloating saves or polluting undoable game rules history.
  3. **Ephemeral presence state:** Live peer cursors and temporary board pings—never saved and never triggering game recomputation.
- **Built-in `/debug` workbench:** Treat visual observability as first-class—maintain a production component gallery (exact-scale components with live state toggles and reference scan comparisons), deterministic state checkpoints for visual polish, and an in-app feedback capture flow attaching screenshots and reproducible saves.
- **Independent design review:** Tests, type checks, and a clean console cannot tell a tabletop from a dashboard. `bun run lint:design` enforces the rules a regex can check (native dropdowns and `title` tooltips, scrollboxes, truncation, raw colors, fonts, z-index layers, and easing curves). When building a new player-facing surface/artifact or making a significant design or layout change (never for small tweaks or `/debug` workbench routes), the calibrated `design-critic` skill has a fresh Gemini 4 Neon agent judge the running screens against this document and the approved map renderer reference captures in `docs/design/reference/` (`01-renderer-desk-1440x900.png` and `02-renderer-passport-open-1440x900.png`), which outrank the critic's own taste.
- **Verify on the real app:** Keep millisecond pure-logic tests in `@repo/game` and `@repo/shared`; verify visual craft, motion continuity, and real interactions directly against the running client.

---

## 10. Guiding Tradeoffs

| We Choose | Over | Why | Accepted Tradeoff |
|---|---|---|---|
| **Tabletop brought to life (object permanence & spreads)** | Static admin layouts & instant pop-in | Makes the game feel tactile, legible, and deeply atmospheric | Requires deliberate flight/folder animations and dynamic layout math |
| **Earned physical rituals (Game Box, tearing, scratching)** | Auto-resolved unlock dialogs & instant deletes | Preserves legacy drama and sets up hidden-in-plain-sight reveals like the false box bottom | Adds intentional tactile steps to major campaign unlocks and destructions |
| **Storyboarded, audited unlock sequences** | Simultaneous cardboard dumps & silent HUD changes | Keeps unboxing magical while preventing screen clutter and making every new mechanic and resting place obvious | Requires upfront physical-to-digital auditing and beat-by-beat choreography per unlock |
| **Separate passports unlocked on reveal + travel-stamp pages** | Pre-printed 3-page physical passport booklet | Hides future identities so earning a second and third passport hits like a real twist, while rewarding travel with flavor stamps | UI manages a growing stack of affiliation-styled booklets over `@repo/game`'s agent passport model |
| **Profile-governed, multi-dimensional cast & brisk voices** | Ad-hoc flavor lines, one-note tropes & slow narration | Keeps canonical and new 1962 characters cohesive, unmistakable, and pleasant to listen to across a full campaign | Every recurring character needs a maintained profile and distinct casting lane in `docs/CHARACTERS.md` |
| **Single semantic token source (`theme.css` + `tokens.ts`)** | Hardcoded colors, fonts, and ad-hoc styles | Zero visual drift, instant global tuning, clean separation of design from docs | Strict discipline to reject raw literals in code and docs |
| **Laptop single-screen tabletop (1440×900, holding at 1280×720)** | Mobile-responsive scrolling layouts | Spatial board games need the whole map, seats, and hand visible together | Phones, tablets, and narrow windows are out of scope |
| **Color + pattern/shape redundancy** | Color-only region & faction coding | Keeps six muted regions and three affiliations unmistakable at a glance | Every region and affiliation primitive carries its pattern/emblem |
| **General standing rules** | Per-element micro-specs | Concise guidance that scales cleanly across 12 months of legacy mechanics | Agents apply judgment consistently and push back on edge cases |
| **Compact persisted drawings in save file** | Ephemeral-only annotations | Tactical notes survive across sessions and reloads like markings on a real board | Needs compact stroke encoding kept separate from rules undo |
| **Focus-gated ambient animations** | Either completely static UI or spinning background loops | Keeps the table feeling alive while respecting battery and CPU when unfocused | Ambient cues must stick to cheap compositor properties and respect focus state |
| **Cue-driven reactive animation (`AnimationCue`)** | Timer-blocked engine state | Instant rules core, identical peer/replay playback, clean undo & seeking | Client layer coordinates visual choreography from the cue stream |

---

## 11. Anti-Patterns to Reject on Sight

1. **Silent guideline drift:** Implementing a request that violates `DESIGN.md` without pushing back to either follow the rule or intentionally update the guideline and refactor.
2. **Raw styling literals:** Hardcoding hex colors, font-family names, or arbitrary z-index values in components or design docs instead of semantic tokens.
3. **Auto-resolved rituals & unstoryboarded unlock dumps:** Skipping tactile unlocks behind instant toasts, dumping every piece of physical cardboard onto the screen at once, failing to animate unlocked items into their real resting place (with deck shuffles), or silently popping in new UI chrome without an emphasis beat.
4. **One-note characters, overlapping casts, or slow droning voices:** Generating character art, lines, or voices without a profile in `docs/CHARACTERS.md`, casting visually or vocally similar characters, introducing anachronistic/inconsistent tone, or giving talkative characters slow-paced voices.
5. **Vanishing elements, sterile forms & boring "file cabinet / blank paper container" layouts:** Blinking cards/clippings out of existence instead of animating them into their folder/briefcase/pile, boxing tabletop controls into bordered SaaS cards and dropdowns, or dumping flat beige rectangular boxes with empty dead paper space instead of vivid, high-hierarchy tabletop craft.
6. **Native browser chrome & pointer-blocking tooltips:** Using HTML `title` attributes, leaving icon-only buttons without custom hover inspection, allowing browser autofill popups, or letting non-interactive tooltips intercept pointer events (`pointer-events` must be `none` unless clickable).
7. **Show AND tell, excessive descriptions & AI alliteration:** Writing helper prose, overwritten AI-alliterative taglines, redundant labels, or static legends next to visuals that already express the state.
8. **Color-only encoding:** Showing a region hue without its pattern or an affiliation color without its medallion emblem.
9. **Spy-movie neon or Season 2 carry-over:** Matrix-green CRT terminals, antiquarian serifs, or warm maritime sepia styling that clashes with 1962 modernist print.
10. **Split-brain rules, recreated prior art, CSS material fakes, or `/debug` doppelgängers:** Duplicating legality checks in UI components instead of reading `@repo/game`, recreating a component/painter/3D part that already exists instead of extending the one source of truth, using CSS `linear-gradient` or binary CSS toggles to fake physical wood/metal/paper/rituals, or building simplified stand-in mockups inside `/debug/*/+page.svelte`.
11. **Scrollboxes, `...` truncation, and unfocused CPU burn:** Solving dense spreads with scrollbars or letting ambient animations and render loops run when the tab is unfocused or hidden.
12. **Phone layouts and self-graded major design work:** Adding breakpoints or checks for phones and narrow windows, or calling a new UI surface or significant design/layout change done on green checks, a clean console, or the author's own review instead of a `design-critic` PASS.
